from datetime import datetime, date
from decimal import Decimal
from typing import List, Optional
from pydantic import BaseModel, Field

# --- Item Schemas ---
class ItemBase(BaseModel):
    name: str
    category: str
    unit: str = "each"
    unit_price: Decimal
    barcode: Optional[str] = None
    is_active: bool = True

class ItemCreate(ItemBase):
    pass

class ItemUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    unit: Optional[str] = None
    unit_price: Optional[Decimal] = None
    barcode: Optional[str] = None
    is_active: Optional[bool] = None

class ItemResponse(ItemBase):
    id: int

    class Config:
        from_attributes = True


# --- Customer Schemas ---
class CustomerBase(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    notes: Optional[str] = None

class CustomerCreate(CustomerBase):
    pass

class CustomerUpdate(CustomerBase):
    pass

class CustomerResponse(BaseModel):
    id: int
    name: Optional[str] = None
    phone: Optional[str] = None
    notes: Optional[str] = None
    visit_count: int = 0
    last_visit_at: Optional[datetime] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class PaginatedCustomersResponse(BaseModel):
    items: List[CustomerResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
    has_next: bool
    has_prev: bool


# --- Sale Schemas ---
class SaleItemCreate(BaseModel):
    item_id: Optional[int] = None
    description: str
    quantity: Decimal = Field(gt=0)
    unit_price: Decimal = Field(ge=0)

class SaleItemResponse(BaseModel):
    id: int
    item_id: Optional[int]
    description: str
    quantity: Decimal
    unit_price: Decimal
    line_total: Decimal
    category: Optional[str] = "other"

    class Config:
        from_attributes = True

class SalePaymentResponse(BaseModel):
    id: int
    sale_id: int
    amount: Decimal
    payment_method: str
    payment_type: str
    note: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class SalePaymentCreate(BaseModel):
    amount: Decimal = Field(gt=0)
    payment_method: str = "cash"  # 'cash' | 'card' | 'bank'
    note: Optional[str] = None
    mark_completed: bool = False

class SaleCreate(BaseModel):
    cashier_id: Optional[int] = None
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    order_status: Optional[str] = "completed"
    notes: Optional[str] = None
    items: List[SaleItemCreate]
    discount: Decimal = Field(default=Decimal("0.00"), ge=0)
    tax_amount: Decimal = Field(default=Decimal("0.00"), ge=0)
    advance_paid: Decimal = Field(default=Decimal("0.00"), ge=0)
    paid_amount: Optional[Decimal] = Field(default=None, ge=0)
    tendered_amount: Optional[Decimal] = Field(default=None, ge=0)
    payment_method: str = "cash"  # 'cash' | 'card' | 'bank'

class SaleUpdate(BaseModel):
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    order_status: Optional[str] = None
    notes: Optional[str] = None

class SaleFullUpdate(BaseModel):
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    order_status: Optional[str] = None
    notes: Optional[str] = None
    items: List[SaleItemCreate]
    discount: Decimal = Field(default=Decimal("0.00"), ge=0)
    tax_amount: Decimal = Field(default=Decimal("0.00"), ge=0)
    payment_method: str = "cash"
    paid_amount: Optional[Decimal] = Field(default=None, ge=0)
    advance_paid: Optional[Decimal] = Field(default=None, ge=0)
    tendered_amount: Optional[Decimal] = Field(default=None, ge=0)
    edit_reason: Optional[str] = None

class SaleResponse(BaseModel):
    id: int
    bill_number: str
    cashier_id: Optional[int]
    customer_id: Optional[int] = None
    customer_name: Optional[str] = None
    customer_phone: Optional[str] = None
    order_status: str = "completed"
    notes: Optional[str] = None
    subtotal: Decimal
    discount: Decimal
    tax_amount: Decimal
    total: Decimal
    advance_paid: Decimal = Decimal("0.00")
    paid_amount: Decimal = Decimal("0.00")
    balance_due: Decimal = Decimal("0.00")
    tendered_amount: Optional[Decimal] = None
    change_amount: Decimal = Decimal("0.00")
    payment_method: str
    created_at: datetime
    updated_at: Optional[datetime] = None
    items: List[SaleItemResponse]
    payments: List[SalePaymentResponse] = []

    class Config:
        from_attributes = True


# --- WhatsApp Schemas ---
class WhatsAppSendRequest(BaseModel):
    message_type: str = "bill"  # 'bill' | 'status' | 'custom'
    status: Optional[str] = None  # 'received' | 'in_progress' | 'ready' | 'completed'
    phone: Optional[str] = None   # Override phone if desired
    custom_message: Optional[str] = None
    send_direct: bool = False     # Attempt sending via Cloud API / Twilio if credentials configured

class WhatsAppSendResponse(BaseModel):
    success: bool
    phone: str
    message: str
    wa_link: str
    sent_via_api: bool = False
    details: Optional[str] = None


# --- Expense Schemas ---
class ExpenseCreate(BaseModel):
    expense_date: Optional[date] = None
    category: str  # 'ink' | 'paper' | 'electricity' | 'rent' | 'maintenance' | 'other'
    amount: Decimal = Field(gt=0)
    description: Optional[str] = None
    created_by: Optional[int] = None

class ExpenseResponse(BaseModel):
    id: int
    expense_date: date
    category: str
    amount: Decimal
    description: Optional[str]
    created_by: Optional[int]
    created_at: datetime

    class Config:
        from_attributes = True


# --- Cashbook Schemas ---
class CashbookEntryResponse(BaseModel):
    id: int
    entry_date: date
    entry_type: str  # 'cash_in' | 'cash_out'
    category: str
    reference_table: Optional[str]
    reference_id: Optional[int]
    amount: Decimal
    running_balance: Decimal
    note: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True

class CashAdjustmentCreate(BaseModel):
    amount: Decimal
    entry_type: str  # 'cash_in' | 'cash_out'
    category: str  # 'owner_deposit' | 'owner_withdrawal'
    note: Optional[str] = None

class OpeningFloatCreate(BaseModel):
    amount: Decimal = Field(ge=0)
    note: Optional[str] = "Morning cash float"

class CashBalanceResponse(BaseModel):
    running_balance: Decimal
    has_opening_float: bool
    opening_amount: Optional[Decimal] = None
    entries_count: int



# --- Reports Schemas ---
class ReconciliationStatus(BaseModel):
    is_balanced: bool
    cashbook_balance: Decimal
    calculated_cash_position: Decimal
    difference: Decimal
    explanation: str

class DailyReportResponse(BaseModel):
    date: str
    total_sales: Decimal
    sales_count: int
    cash_sales: Decimal
    card_sales: Decimal
    bank_sales: Decimal
    total_collected: Decimal = Decimal("0.00")
    total_balance_due: Decimal = Decimal("0.00")
    pending_receivables: Decimal = Decimal("0.00")
    total_expenses: Decimal
    expenses_count: int
    net_profit: Decimal
    current_cashbook_balance: Decimal
    reconciliation: ReconciliationStatus

class MonthlyReportResponse(BaseModel):
    month: str
    total_sales: Decimal
    sales_count: int
    total_expenses: Decimal
    expenses_count: int
    net_profit: Decimal
    category_breakdown: dict
    expense_breakdown: dict


# --- User & Auth Schemas ---
class UserLogin(BaseModel):
    email: str
    password: str

class UserResponse(BaseModel):
    id: int
    name: str
    email: str
    role: str
    created_at: datetime

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse
