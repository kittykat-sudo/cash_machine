from datetime import datetime, date, timezone
from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session, joinedload, selectinload
from sqlalchemy import func, or_

from app.database import get_db
from app.models import Sale, SaleItem, SalePayment, User
from app.schemas import (
    SaleCreate,
    SaleResponse,
    SaleUpdate,
    SaleFullUpdate,
    SalePaymentCreate,
    WhatsAppSendRequest,
    WhatsAppSendResponse,
)
from app.services.redis_service import redis_service
from app.services.cashbook_service import record_cashbook_transaction
from app.services.whatsapp_service import whatsapp_service
from app.services.customer_service import upsert_customer
from app.routers.auth import get_current_user

router = APIRouter(prefix="/sales", tags=["sales"])

VALID_PAYMENT_METHODS = ("cash", "card", "bank")
VALID_ORDER_STATUSES = ("pending", "in_progress", "ready", "completed", "cancelled")


def _find_sale(db: Session, identifier: str, lock: bool = False) -> Sale:
    query = db.query(Sale)
    if not lock:
        query = query.options(
            joinedload(Sale.items).joinedload(SaleItem.item),
            selectinload(Sale.payments),
        )
    if identifier.isdigit():
        query = query.filter(Sale.id == int(identifier))
    else:
        query = query.filter(Sale.bill_number == identifier)
    if lock:
        query = query.with_for_update()

    sale = query.first()
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found")
    return sale


def _validate_payment_method(method: Optional[str]) -> str:
    clean = (method or "cash").strip().lower()
    if clean not in VALID_PAYMENT_METHODS:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid payment_method '{method}'. Must be one of {VALID_PAYMENT_METHODS}",
        )
    return clean


def _validate_order_status(order_status: Optional[str]) -> str:
    clean = (order_status or "completed").strip().lower()
    if clean not in VALID_ORDER_STATUSES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid status '{order_status}'. Must be one of {VALID_ORDER_STATUSES}",
        )
    return clean


def _compute_items_and_totals(items, discount_val, tax_val):
    if not items:
        raise HTTPException(status_code=400, detail="Bill must contain at least one item")

    subtotal = Decimal("0.00")
    sale_items_data = []

    for item_data in items:
        qty = Decimal(str(item_data.quantity))
        price = Decimal(str(item_data.unit_price))
        line_total = qty * price
        subtotal += line_total
        sale_items_data.append({
            "item_id": item_data.item_id,
            "description": item_data.description.strip(),
            "quantity": qty,
            "unit_price": price,
            "line_total": line_total,
        })

    discount = Decimal(str(discount_val or 0))
    tax_amount = Decimal(str(tax_val or 0))
    total = max(Decimal("0.00"), subtotal - discount + tax_amount)
    return subtotal, discount, tax_amount, total, sale_items_data


@router.post("", response_model=SaleResponse, status_code=status.HTTP_201_CREATED)
def create_sale(
    sale_in: SaleCreate,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user)
):
    clean_payment_method = _validate_payment_method(sale_in.payment_method)
    clean_order_status = _validate_order_status(sale_in.order_status)
    subtotal, discount, tax_amount, total, sale_items_data = _compute_items_and_totals(
        sale_in.items, sale_in.discount, sale_in.tax_amount
    )

    raw_advance = Decimal(str(sale_in.advance_paid or 0))
    if sale_in.paid_amount is not None:
        paid_amount = Decimal(str(sale_in.paid_amount))
    elif raw_advance > 0:
        paid_amount = raw_advance
    else:
        paid_amount = total

    if paid_amount < Decimal("0.00"):
        raise HTTPException(status_code=400, detail="Paid amount cannot be negative")
    if paid_amount > total:
        raise HTTPException(
            status_code=400,
            detail=f"Advance/paid amount (Rs. {paid_amount:.2f}) cannot exceed bill total (Rs. {total:.2f})",
        )

    balance_due = max(Decimal("0.00"), total - paid_amount)
    if raw_advance > 0:
        advance_paid = min(raw_advance, paid_amount)
    elif balance_due > Decimal("0.00"):
        advance_paid = paid_amount
    else:
        advance_paid = Decimal("0.00")

    if sale_in.tendered_amount is not None:
        tendered_amount = Decimal(str(sale_in.tendered_amount))
        if tendered_amount < paid_amount:
            raise HTTPException(
                status_code=400,
                detail=f"Customer paying amount (Rs. {tendered_amount:.2f}) cannot be less than paid amount (Rs. {paid_amount:.2f})",
            )
        change_amount = max(Decimal("0.00"), tendered_amount - paid_amount)
    else:
        tendered_amount = paid_amount
        change_amount = Decimal("0.00")

    # Fallback count in case Redis is offline
    today_start = datetime.combine(date.today(), datetime.min.time())
    db_count = db.query(Sale).filter(Sale.created_at >= today_start).count()

    bill_number = redis_service.generate_bill_number(db_fallback_count=db_count)
    cashier_id = sale_in.cashier_id or (current_user.id if current_user else None)

    try:
        # 0. Auto-save / update customer directory entry when name or phone is provided
        clean_customer_name = sale_in.customer_name.strip() if sale_in.customer_name and sale_in.customer_name.strip() else None
        clean_customer_phone = sale_in.customer_phone.strip() if sale_in.customer_phone and sale_in.customer_phone.strip() else None
        customer = upsert_customer(
            db=db,
            name=clean_customer_name,
            phone=clean_customer_phone,
            increment_visit=True,
        )

        # 1. Create Sale Header
        new_sale = Sale(
            bill_number=bill_number,
            customer_id=customer.id if customer else None,
            customer_name=clean_customer_name,
            customer_phone=clean_customer_phone,
            order_status=clean_order_status,
            notes=sale_in.notes.strip() if sale_in.notes else None,
            cashier_id=cashier_id,
            subtotal=subtotal,
            discount=discount,
            tax_amount=tax_amount,
            total=total,
            advance_paid=advance_paid,
            paid_amount=paid_amount,
            balance_due=balance_due,
            tendered_amount=tendered_amount,
            change_amount=change_amount,
            payment_method=clean_payment_method,
        )
        db.add(new_sale)
        db.flush()

        # 2. Create Sale Items
        for item_dict in sale_items_data:
            s_item = SaleItem(
                sale_id=new_sale.id,
                item_id=item_dict["item_id"],
                description=item_dict["description"],
                quantity=item_dict["quantity"],
                unit_price=item_dict["unit_price"],
                line_total=item_dict["line_total"],
            )
            db.add(s_item)

        # 3. Record Initial Payment & Cashbook Transaction if paid_amount > 0
        if paid_amount > Decimal("0.00"):
            is_partial = balance_due > Decimal("0.00")
            db.add(
                SalePayment(
                    sale_id=new_sale.id,
                    amount=paid_amount,
                    payment_method=clean_payment_method,
                    payment_type="advance" if is_partial else "full",
                    note=(
                        f"Advance payment (Balance: Rs. {balance_due:.2f})"
                        if is_partial
                        else "Full payment at billing"
                    ),
                )
            )

            cust_suffix = (
                f" - {sale_in.customer_name.strip()}"
                if sale_in.customer_name and sale_in.customer_name.strip()
                else ""
            )
            prefix = "Advance for Bill" if is_partial else "Bill"
            bal_suffix = f" [Bal: Rs. {balance_due:.2f}]" if is_partial else ""
            record_cashbook_transaction(
                db=db,
                entry_type="cash_in",
                category="sale",
                amount=paid_amount,
                reference_table="sales",
                reference_id=new_sale.id,
                note=f"{prefix} #{bill_number} ({clean_payment_method.upper()}){cust_suffix}{bal_suffix}",
            )

        db.commit()
        return _find_sale(db, str(new_sale.id))

    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to record sale: {str(e)}"
        )

@router.get("", response_model=List[SaleResponse])
def get_sales(
    date_str: Optional[str] = Query(None, alias="date", description="Filter by date (YYYY-MM-DD)"),
    month: Optional[str] = Query(None, description="Filter by month (YYYY-MM)"),
    start_date: Optional[str] = Query(None, description="Start date (YYYY-MM-DD)"),
    end_date: Optional[str] = Query(None, description="End date (YYYY-MM-DD)"),
    status_filter: Optional[str] = Query(None, alias="status", description="Filter by order status (pending, in_progress, ready, completed, cancelled)"),
    has_balance: Optional[bool] = Query(None, description="Filter bills with unpaid balance due"),
    search: Optional[str] = Query(None, description="Search term for bill#, customer, phone, or item description"),
    limit: int = Query(500, le=2000),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db)
):
    query = db.query(Sale).options(
        joinedload(Sale.items).joinedload(SaleItem.item),
        selectinload(Sale.payments),
    )

    if status_filter and status_filter.lower() != "all":
        query = query.filter(Sale.order_status == status_filter.lower())

    if has_balance is True:
        query = query.filter(Sale.balance_due > 0, Sale.order_status != "cancelled")
    elif has_balance is False:
        query = query.filter(Sale.balance_due <= 0)

    if month:
        try:
            target_dt = datetime.strptime(month, "%Y-%m")
            year = target_dt.year
            m = target_dt.month
            start_d = date(year, m, 1)
            end_d = date(year + 1, 1, 1) if m == 12 else date(year, m + 1, 1)
            start_dt = datetime.combine(start_d, datetime.min.time())
            end_dt = datetime.combine(end_d, datetime.min.time())
            query = query.filter(Sale.created_at >= start_dt, Sale.created_at < end_dt)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid month format, expected YYYY-MM")
    elif date_str:
        try:
            target_date = datetime.strptime(date_str, "%Y-%m-%d").date()
            start_dt = datetime.combine(target_date, datetime.min.time())
            end_dt = datetime.combine(target_date, datetime.max.time())
            query = query.filter(Sale.created_at >= start_dt, Sale.created_at <= end_dt)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid date format, expected YYYY-MM-DD")
    else:
        if start_date:
            try:
                s_date = datetime.strptime(start_date, "%Y-%m-%d").date()
                query = query.filter(Sale.created_at >= datetime.combine(s_date, datetime.min.time()))
            except ValueError:
                raise HTTPException(status_code=400, detail="Invalid start_date format, expected YYYY-MM-DD")
        if end_date:
            try:
                e_date = datetime.strptime(end_date, "%Y-%m-%d").date()
                query = query.filter(Sale.created_at <= datetime.combine(e_date, datetime.max.time()))
            except ValueError:
                raise HTTPException(status_code=400, detail="Invalid end_date format, expected YYYY-MM-DD")

    if search and search.strip():
        term = f"%{search.strip().lower()}%"
        subquery = db.query(SaleItem.sale_id).filter(func.lower(SaleItem.description).like(term))
        query = query.filter(
            or_(
                func.lower(Sale.bill_number).like(term),
                func.lower(Sale.customer_name).like(term),
                func.lower(Sale.customer_phone).like(term),
                Sale.id.in_(subquery)
            )
        )

    return query.order_by(Sale.created_at.desc(), Sale.id.desc()).offset(offset).limit(limit).all()

@router.get("/{identifier}", response_model=SaleResponse)
def get_sale(identifier: str, db: Session = Depends(get_db)):
    return _find_sale(db, identifier)

@router.patch("/{identifier}", response_model=SaleResponse)
def update_sale(
    identifier: str,
    update_data: SaleUpdate,
    db: Session = Depends(get_db)
):
    sale = _find_sale(db, identifier, lock=True)

    if update_data.customer_name is not None:
        sale.customer_name = update_data.customer_name.strip() if update_data.customer_name else None
    if update_data.customer_phone is not None:
        sale.customer_phone = update_data.customer_phone.strip() if update_data.customer_phone else None
    if update_data.customer_name is not None or update_data.customer_phone is not None:
        customer = upsert_customer(
            db=db,
            name=sale.customer_name,
            phone=sale.customer_phone,
            increment_visit=False,
        )
        if customer:
            sale.customer_id = customer.id
    if update_data.order_status is not None:
        sale.order_status = _validate_order_status(update_data.order_status)
    if update_data.notes is not None:
        sale.notes = update_data.notes.strip() if update_data.notes else None
    sale.updated_at = datetime.now(timezone.utc)

    db.commit()
    return _find_sale(db, str(sale.id))


@router.put("/{identifier}", response_model=SaleResponse)
def edit_sale(
    identifier: str,
    sale_in: SaleFullUpdate,
    db: Session = Depends(get_db)
):
    clean_payment_method = _validate_payment_method(sale_in.payment_method)
    subtotal, discount, tax_amount, total, sale_items_data = _compute_items_and_totals(
        sale_in.items, sale_in.discount, sale_in.tax_amount
    )

    sale = _find_sale(db, identifier, lock=True)
    clean_order_status = (
        _validate_order_status(sale_in.order_status)
        if sale_in.order_status is not None
        else sale.order_status
    )

    old_paid = Decimal(str(sale.paid_amount or 0))
    old_advance = Decimal(str(sale.advance_paid or 0))

    if sale_in.paid_amount is not None:
        new_paid = Decimal(str(sale_in.paid_amount))
    else:
        new_paid = min(old_paid, total)

    if new_paid < Decimal("0.00"):
        raise HTTPException(status_code=400, detail="Paid amount cannot be negative")
    if new_paid > total:
        raise HTTPException(
            status_code=400,
            detail=f"Paid amount (Rs. {new_paid:.2f}) cannot exceed new bill total (Rs. {total:.2f})",
        )

    new_balance_due = max(Decimal("0.00"), total - new_paid)

    if sale_in.advance_paid is not None:
        new_advance = min(Decimal(str(sale_in.advance_paid)), new_paid)
    elif new_balance_due > Decimal("0.00") and new_paid > Decimal("0.00") and old_advance == Decimal("0.00"):
        new_advance = new_paid
    else:
        new_advance = min(old_advance, new_paid)

    if sale_in.tendered_amount is not None:
        new_tendered = Decimal(str(sale_in.tendered_amount))
        if new_tendered < new_paid:
            raise HTTPException(
                status_code=400,
                detail=f"Customer paying amount (Rs. {new_tendered:.2f}) cannot be less than paid amount (Rs. {new_paid:.2f})",
            )
        new_change = max(Decimal("0.00"), new_tendered - new_paid)
    else:
        new_tendered = new_paid
        new_change = Decimal("0.00")

    try:
        # 1. Replace bill line items
        sale.items.clear()
        db.flush()

        for item_dict in sale_items_data:
            sale.items.append(
                SaleItem(
                    item_id=item_dict["item_id"],
                    description=item_dict["description"],
                    quantity=item_dict["quantity"],
                    unit_price=item_dict["unit_price"],
                    line_total=item_dict["line_total"],
                )
            )

        # 2. Update bill header
        sale.customer_name = sale_in.customer_name.strip() if sale_in.customer_name else None
        sale.customer_phone = sale_in.customer_phone.strip() if sale_in.customer_phone else None
        customer = upsert_customer(
            db=db,
            name=sale.customer_name,
            phone=sale.customer_phone,
            increment_visit=False,
        )
        sale.customer_id = customer.id if customer else None
        sale.order_status = clean_order_status
        sale.notes = sale_in.notes.strip() if sale_in.notes else None
        sale.subtotal = subtotal
        sale.discount = discount
        sale.tax_amount = tax_amount
        sale.total = total
        sale.advance_paid = new_advance
        sale.paid_amount = new_paid
        sale.balance_due = new_balance_due
        sale.tendered_amount = new_tendered
        sale.change_amount = new_change
        sale.payment_method = clean_payment_method
        sale.updated_at = datetime.now(timezone.utc)
        db.flush()

        # 3. Record cashbook and payment delta if paid_amount changed
        delta = new_paid - old_paid
        if delta != Decimal("0.00"):
            reason = sale_in.edit_reason.strip() if sale_in.edit_reason and sale_in.edit_reason.strip() else "Bill edited"
            cust_suffix = f" - {sale.customer_name}" if sale.customer_name else ""
            db.add(
                SalePayment(
                    sale_id=sale.id,
                    amount=delta,
                    payment_method=clean_payment_method,
                    payment_type="adjustment",
                    note=reason,
                )
            )

            if delta > Decimal("0.00"):
                record_cashbook_transaction(
                    db=db,
                    entry_type="cash_in",
                    category="sale",
                    amount=delta,
                    reference_table="sales",
                    reference_id=sale.id,
                    note=f"Bill #{sale.bill_number} edited (+Rs. {delta:.2f}, {clean_payment_method.upper()}){cust_suffix}",
                )
            else:
                refund_amt = abs(delta)
                record_cashbook_transaction(
                    db=db,
                    entry_type="cash_out",
                    category="sale_adjustment",
                    amount=refund_amt,
                    reference_table="sales",
                    reference_id=sale.id,
                    note=f"Bill #{sale.bill_number} edited (-Rs. {refund_amt:.2f} adjustment){cust_suffix}",
                )

        db.commit()
        return _find_sale(db, str(sale.id))

    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to edit bill: {str(e)}",
        )


@router.post("/{identifier}/payments", response_model=SaleResponse)
def collect_sale_payment(
    identifier: str,
    payment_in: SalePaymentCreate,
    db: Session = Depends(get_db)
):
    clean_method = _validate_payment_method(payment_in.payment_method)
    sale = _find_sale(db, identifier, lock=True)

    if sale.order_status == "cancelled":
        raise HTTPException(status_code=400, detail="Cannot collect payment on a cancelled bill")

    current_paid = Decimal(str(sale.paid_amount or 0))
    total = Decimal(str(sale.total or 0))
    current_balance = max(Decimal("0.00"), total - current_paid)

    if current_balance <= Decimal("0.00"):
        raise HTTPException(status_code=400, detail="This bill is already paid in full")

    pay_amt = Decimal(str(payment_in.amount))
    if pay_amt > current_balance:
        raise HTTPException(
            status_code=400,
            detail=f"Payment (Rs. {pay_amt:.2f}) exceeds remaining balance (Rs. {current_balance:.2f})",
        )

    try:
        new_paid = current_paid + pay_amt
        new_balance = max(Decimal("0.00"), total - new_paid)

        sale.paid_amount = new_paid
        sale.balance_due = new_balance
        sale.updated_at = datetime.now(timezone.utc)
        if payment_in.mark_completed:
            sale.order_status = "completed"

        note_text = payment_in.note.strip() if payment_in.note and payment_in.note.strip() else "Balance payment collected"
        db.add(
            SalePayment(
                sale_id=sale.id,
                amount=pay_amt,
                payment_method=clean_method,
                payment_type="balance",
                note=note_text,
            )
        )

        cust_suffix = f" - {sale.customer_name}" if sale.customer_name else ""
        bal_suffix = f" [Bal: Rs. {new_balance:.2f}]" if new_balance > Decimal("0.00") else " [Settled]"
        record_cashbook_transaction(
            db=db,
            entry_type="cash_in",
            category="sale",
            amount=pay_amt,
            reference_table="sales",
            reference_id=sale.id,
            note=f"Balance for Bill #{sale.bill_number} ({clean_method.upper()}){cust_suffix}{bal_suffix}",
        )

        db.commit()
        return _find_sale(db, str(sale.id))

    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to record balance payment: {str(e)}",
        )


@router.patch("/{identifier}/status", response_model=SaleResponse)
def update_sale_status(
    identifier: str,
    new_status: str = Query(..., description="New order status (pending, in_progress, ready, completed, cancelled)"),
    db: Session = Depends(get_db)
):
    sale = _find_sale(db, identifier, lock=True)
    sale.order_status = _validate_order_status(new_status)
    sale.updated_at = datetime.now(timezone.utc)
    db.commit()
    return _find_sale(db, str(sale.id))

@router.post("/{identifier}/whatsapp", response_model=WhatsAppSendResponse)
def send_sale_whatsapp(
    identifier: str,
    req: WhatsAppSendRequest,
    db: Session = Depends(get_db)
):
    sale = _find_sale(db, identifier)

    target_phone = req.phone or sale.customer_phone
    if not target_phone or not target_phone.strip():
        raise HTTPException(
            status_code=400,
            detail="No customer WhatsApp number found for this order. Please provide a phone number."
        )

    # Generate message content
    if req.message_type == "bill":
        msg = whatsapp_service.build_bill_message(sale)
    elif req.message_type == "status":
        status_to_use = req.status or sale.order_status or "received"
        msg = whatsapp_service.build_progress_message(sale, status=status_to_use, custom_text=req.custom_message)
    elif req.message_type == "custom":
        msg = req.custom_message or ""
        if not msg.strip():
            raise HTTPException(status_code=400, detail="custom_message cannot be empty for custom message type")
    else:
        raise HTTPException(status_code=400, detail=f"Unsupported message_type '{req.message_type}'")

    wa_link = whatsapp_service.build_wa_link(target_phone, msg)

    sent_via_api = False
    details = None

    if req.send_direct:
        api_result = whatsapp_service.send_via_api(target_phone, msg)
        sent_via_api = api_result.get("success", False) and api_result.get("provider") in ("bridge", "meta_cloud", "twilio")
        details = api_result.get("error") or api_result.get("info") or str(api_result.get("response") or "")

    return WhatsAppSendResponse(
        success=True,
        phone=target_phone,
        message=msg,
        wa_link=wa_link,
        sent_via_api=sent_via_api,
        details=details
    )
