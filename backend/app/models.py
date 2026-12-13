from datetime import datetime, date
from sqlalchemy import (
    Column, Integer, String, Text, Numeric, Boolean, Date, DateTime, ForeignKey
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(Text, nullable=False)
    email = Column(Text, unique=True, nullable=False, index=True)
    password_hash = Column(Text, nullable=False)
    role = Column(Text, nullable=False, default="cashier")  # 'admin' | 'cashier'
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    sales = relationship("Sale", back_populates="cashier")
    expenses = relationship("Expense", back_populates="creator")


class Item(Base):
    __tablename__ = "items"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(Text, nullable=False)
    category = Column(Text, nullable=False, index=True)  # 'printing' | 'photocopy' | 'lamination' | 'binding' | 'stationery' | 'other'
    unit = Column(Text, nullable=False, default="each")
    unit_price = Column(Numeric(12, 2), nullable=False)
    barcode = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True)


class Customer(Base):
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(Text, nullable=True, index=True)
    phone = Column(Text, nullable=True, index=True)
    normalized_phone = Column(Text, nullable=True, index=True)
    notes = Column(Text, nullable=True)
    visit_count = Column(Integer, nullable=False, default=1)
    last_visit_at = Column(DateTime(timezone=True), server_default=func.now())
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    sales = relationship("Sale", back_populates="customer")


class Sale(Base):
    __tablename__ = "sales"

    id = Column(Integer, primary_key=True, index=True)
    bill_number = Column(Text, unique=True, nullable=False, index=True)
    cashier_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="SET NULL"), nullable=True, index=True)
    customer_name = Column(Text, nullable=True)
    customer_phone = Column(Text, nullable=True)  # WhatsApp / Mobile number
    order_status = Column(Text, nullable=False, default="completed")  # 'pending' | 'in_progress' | 'ready' | 'completed' | 'cancelled'
    notes = Column(Text, nullable=True)
    subtotal = Column(Numeric(12, 2), nullable=False)
    discount = Column(Numeric(12, 2), nullable=False, default=0)
    tax_amount = Column(Numeric(12, 2), nullable=False, default=0)
    total = Column(Numeric(12, 2), nullable=False)
    advance_paid = Column(Numeric(12, 2), nullable=False, default=0)
    paid_amount = Column(Numeric(12, 2), nullable=False, default=0)
    balance_due = Column(Numeric(12, 2), nullable=False, default=0)
    tendered_amount = Column(Numeric(12, 2), nullable=True)
    change_amount = Column(Numeric(12, 2), nullable=False, default=0)
    payment_method = Column(Text, nullable=False, default="cash")  # 'cash' | 'card' | 'bank'
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), nullable=True)

    cashier = relationship("User", back_populates="sales")
    customer = relationship("Customer", back_populates="sales")
    items = relationship("SaleItem", back_populates="sale", cascade="all, delete-orphan")
    payments = relationship(
        "SalePayment",
        back_populates="sale",
        cascade="all, delete-orphan",
        order_by="SalePayment.created_at.asc(), SalePayment.id.asc()",
    )


class SaleItem(Base):
    __tablename__ = "sale_items"

    id = Column(Integer, primary_key=True, index=True)
    sale_id = Column(Integer, ForeignKey("sales.id", ondelete="CASCADE"), nullable=False)
    item_id = Column(Integer, ForeignKey("items.id"), nullable=True)
    description = Column(Text, nullable=False)
    quantity = Column(Numeric(10, 2), nullable=False)
    unit_price = Column(Numeric(12, 2), nullable=False)
    line_total = Column(Numeric(12, 2), nullable=False)

    sale = relationship("Sale", back_populates="items")
    item = relationship("Item")

    @property
    def category(self) -> str:
        return self.item.category if self.item and self.item.category else "other"


class SalePayment(Base):
    __tablename__ = "sale_payments"

    id = Column(Integer, primary_key=True, index=True)
    sale_id = Column(Integer, ForeignKey("sales.id", ondelete="CASCADE"), nullable=False, index=True)
    amount = Column(Numeric(12, 2), nullable=False)
    payment_method = Column(Text, nullable=False, default="cash")  # 'cash' | 'card' | 'bank'
    payment_type = Column(Text, nullable=False, default="full")  # 'full' | 'advance' | 'balance' | 'adjustment'
    note = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    sale = relationship("Sale", back_populates="payments")



class Expense(Base):
    __tablename__ = "expenses"

    id = Column(Integer, primary_key=True, index=True)
    expense_date = Column(Date, nullable=False, default=date.today)
    category = Column(Text, nullable=False)  # 'ink' | 'paper' | 'electricity' | 'rent' | 'maintenance' | 'other'
    amount = Column(Numeric(12, 2), nullable=False)
    description = Column(Text, nullable=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    creator = relationship("User", back_populates="expenses")


class CashbookEntry(Base):
    __tablename__ = "cashbook_entries"

    id = Column(Integer, primary_key=True, index=True)
    entry_date = Column(Date, nullable=False, default=date.today, index=True)
    entry_type = Column(Text, nullable=False)  # 'cash_in' | 'cash_out'
    category = Column(Text, nullable=False)  # 'sale' | 'expense' | 'owner_deposit' | 'owner_withdrawal'
    reference_table = Column(Text, nullable=True)  # 'sales' | 'expenses' | None
    reference_id = Column(Integer, nullable=True)
    amount = Column(Numeric(12, 2), nullable=False)
    running_balance = Column(Numeric(12, 2), nullable=False)
    note = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class EquityLedger(Base):
    __tablename__ = "equity_ledger"

    id = Column(Integer, primary_key=True, index=True)
    entry_date = Column(Date, nullable=False, default=date.today)
    entry_type = Column(Text, nullable=False)  # 'opening_capital' | 'profit_retained' | 'owner_drawing'
    amount = Column(Numeric(12, 2), nullable=False)
    note = Column(Text, nullable=True)
