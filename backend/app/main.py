import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from sqlalchemy import text

from app.config import settings
from app.database import engine, Base, SessionLocal
from app.routers import auth, items, sales, expenses, cashbook, reports, whatsapp, customers
from app.services.customer_service import backfill_customers_from_sales

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("chathura_cash_register")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ensure tables exist (init.sql normally creates them, but this provides double-safety)
    try:
        Base.metadata.create_all(bind=engine)
        logger.info("Database tables verified.")

        # Ensure sales table has newer columns (customer_phone, order_status, notes, advance/balance, updated_at)
        try:
            with engine.connect() as conn:
                conn.execute(text("ALTER TABLE sales ADD COLUMN IF NOT EXISTS customer_phone TEXT;"))
                conn.execute(text("ALTER TABLE sales ADD COLUMN IF NOT EXISTS order_status TEXT NOT NULL DEFAULT 'completed';"))
                conn.execute(text("ALTER TABLE sales ADD COLUMN IF NOT EXISTS notes TEXT;"))
                conn.execute(text("ALTER TABLE sales ADD COLUMN IF NOT EXISTS advance_paid NUMERIC(12,2) NOT NULL DEFAULT 0;"))
                conn.execute(text("ALTER TABLE sales ADD COLUMN IF NOT EXISTS paid_amount NUMERIC(12,2);"))
                conn.execute(text("UPDATE sales SET paid_amount = total WHERE paid_amount IS NULL;"))
                conn.execute(text("ALTER TABLE sales ALTER COLUMN paid_amount SET DEFAULT 0;"))
                conn.execute(text("ALTER TABLE sales ALTER COLUMN paid_amount SET NOT NULL;"))
                conn.execute(text("ALTER TABLE sales ADD COLUMN IF NOT EXISTS balance_due NUMERIC(12,2) NOT NULL DEFAULT 0;"))
                conn.execute(text("ALTER TABLE sales ADD COLUMN IF NOT EXISTS tendered_amount NUMERIC(12,2);"))
                conn.execute(text("ALTER TABLE sales ADD COLUMN IF NOT EXISTS change_amount NUMERIC(12,2) NOT NULL DEFAULT 0;"))
                conn.execute(text("ALTER TABLE sales ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;"))
                conn.execute(text("ALTER TABLE sales ADD COLUMN IF NOT EXISTS customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL;"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS idx_customers_name_lower ON customers (LOWER(name));"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS idx_customers_normalized_phone ON customers (normalized_phone);"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS idx_customers_last_visit ON customers (last_visit_at DESC, visit_count DESC);"))
                conn.execute(text("""
                    INSERT INTO sale_payments (sale_id, amount, payment_method, payment_type, note, created_at)
                    SELECT s.id, s.paid_amount, s.payment_method, 'full', 'Initial payment (migrated)', s.created_at
                    FROM sales s
                    WHERE s.paid_amount > 0
                      AND NOT EXISTS (SELECT 1 FROM sale_payments sp WHERE sp.sale_id = s.id);
                """))
                conn.commit()
                logger.info("Sales schema columns and payment history verified.")

            # Backfill existing historical sales customers into the customers table
            with SessionLocal() as backfill_db:
                linked = backfill_customers_from_sales(backfill_db)
                if linked:
                    logger.info(f"Backfilled and linked {linked} historical sale(s) to customers table.")
        except Exception as col_err:
            logger.warning(f"Note on column verification: {col_err}")

    except Exception as e:
        logger.warning(f"Could not automatically create tables at startup: {e}")
    yield

app = FastAPI(
    title="Chathura Printers Cash Register API",
    description="Backend service for cash register, billing, cashbook, and financial reporting",
    version="1.0.0",
    lifespan=lifespan
)

# CORS setup
origins = [o.strip() for o in settings.ALLOWED_ORIGINS.split(",")] if settings.ALLOWED_ORIGINS != "*" else ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount routers
app.include_router(auth.router, prefix="/api")
app.include_router(items.router, prefix="/api")
app.include_router(sales.router, prefix="/api")
app.include_router(expenses.router, prefix="/api")
app.include_router(cashbook.router, prefix="/api")
app.include_router(reports.router, prefix="/api")
app.include_router(whatsapp.router, prefix="/api")
app.include_router(customers.router, prefix="/api")

@app.get("/")
def root():
    return {
        "service": "Chathura Printers Cash Register API",
        "status": "online",
        "docs": "/docs"
    }

@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "shop": settings.SHOP_NAME,
        "currency": settings.DEFAULT_CURRENCY,
        "timezone": settings.APP_TIMEZONE
    }
