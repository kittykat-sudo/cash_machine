from __future__ import annotations
import re
from datetime import datetime, timezone
from typing import Optional
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models import Customer, Sale


def normalize_customer_phone(phone: Optional[str], default_country_code: str = "94") -> Optional[str]:
    """
    Normalizes a customer phone number into canonical digits for deduplication & search.
    Examples (Sri Lanka default 94):
      '077 868 3088' -> '94778683088'
      '+94 77-8683088' -> '94778683088'
      '778683088' -> '94778683088'
    """
    if not phone:
        return None
    cleaned = re.sub(r"[\s\-\(\)\+]", "", phone.strip())
    if not cleaned:
        return None
    digits = re.sub(r"\D", "", cleaned)
    if not digits:
        return None
    if digits.startswith("0") and len(digits) >= 9:
        return default_country_code + digits[1:]
    if len(digits) == 9 and not digits.startswith(default_country_code):
        return default_country_code + digits
    return digits


def upsert_customer(
    db: Session,
    name: Optional[str],
    phone: Optional[str],
    notes: Optional[str] = None,
    increment_visit: bool = False,
    visit_time: Optional[datetime] = None,
) -> Optional[Customer]:
    """
    Finds an existing customer by normalized phone or case-insensitive name and updates it,
    or inserts a new row into the `customers` table. Returns None if both name and phone are empty.
    """
    clean_name = name.strip() if name and name.strip() else None
    clean_phone = phone.strip() if phone and phone.strip() else None
    clean_notes = notes.strip() if notes and notes.strip() else None

    if not clean_name and not clean_phone:
        return None

    norm_phone = normalize_customer_phone(clean_phone)
    now_ts = visit_time or datetime.now(timezone.utc)
    customer: Optional[Customer] = None

    # 1. Primary lookup: normalized phone number (most reliable unique identifier)
    if norm_phone:
        customer = (
            db.query(Customer)
            .filter(Customer.normalized_phone == norm_phone)
            .order_by(Customer.id.asc())
            .first()
        )

    # 2. Secondary lookup: exact case-insensitive name match when safe
    if customer is None and clean_name:
        if norm_phone:
            # Only merge into an existing name-only record (don't overwrite a different person's phone)
            customer = (
                db.query(Customer)
                .filter(
                    func.lower(Customer.name) == clean_name.lower(),
                    Customer.normalized_phone.is_(None),
                )
                .order_by(Customer.id.asc())
                .first()
            )
        else:
            # No phone given on this bill — link to most recently seen customer with the same name
            customer = (
                db.query(Customer)
                .filter(func.lower(Customer.name) == clean_name.lower())
                .order_by(Customer.last_visit_at.desc().nullslast(), Customer.id.asc())
                .first()
            )

    if customer is not None:
        if clean_name:
            customer.name = clean_name
        if clean_phone:
            customer.phone = clean_phone
            customer.normalized_phone = norm_phone
        if clean_notes is not None:
            customer.notes = clean_notes
        if increment_visit:
            customer.visit_count = (customer.visit_count or 0) + 1
            if customer.last_visit_at is None or now_ts >= customer.last_visit_at:
                customer.last_visit_at = now_ts
        customer.updated_at = datetime.now(timezone.utc)
        db.flush()
        return customer

    new_customer = Customer(
        name=clean_name,
        phone=clean_phone,
        normalized_phone=norm_phone,
        notes=clean_notes,
        visit_count=1 if increment_visit else 0,
        last_visit_at=now_ts,
        created_at=now_ts,
        updated_at=now_ts,
    )
    db.add(new_customer)
    db.flush()
    return new_customer


def backfill_customers_from_sales(db: Session) -> int:
    """
    Populates `customers` from historical `sales` rows that do not yet have `customer_id` linked.
    Safe and idempotent to run on startup.
    """
    unlinked_sales = (
        db.query(Sale)
        .filter(
            Sale.customer_id.is_(None),
            (Sale.customer_name.isnot(None)) | (Sale.customer_phone.isnot(None)),
        )
        .order_by(Sale.created_at.asc(), Sale.id.asc())
        .all()
    )

    linked_count = 0
    for sale in unlinked_sales:
        has_name = bool(sale.customer_name and sale.customer_name.strip())
        has_phone = bool(sale.customer_phone and sale.customer_phone.strip())
        if not has_name and not has_phone:
            continue
        customer = upsert_customer(
            db=db,
            name=sale.customer_name,
            phone=sale.customer_phone,
            increment_visit=True,
            visit_time=sale.created_at,
        )
        if customer:
            sale.customer_id = customer.id
            linked_count += 1

    if linked_count > 0:
        db.commit()
    return linked_count
