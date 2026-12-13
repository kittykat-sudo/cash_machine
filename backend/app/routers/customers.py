import math
import re
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import case, func, or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Customer
from app.schemas import (
    CustomerCreate,
    CustomerResponse,
    CustomerUpdate,
    PaginatedCustomersResponse,
)
from app.services.customer_service import normalize_customer_phone, upsert_customer

router = APIRouter(prefix="/customers", tags=["customers"])


@router.get("", response_model=PaginatedCustomersResponse)
def list_customers(
    search: Optional[str] = Query(None, description="Search by customer name or phone number"),
    has_phone: Optional[bool] = Query(None, description="Filter to customers who have a saved phone number"),
    page: int = Query(1, ge=1, description="1-based page number"),
    page_size: int = Query(10, ge=1, le=500, description="Number of customers per page"),
    db: Session = Depends(get_db),
):
    query = db.query(Customer)

    if has_phone is True:
        query = query.filter(
            Customer.phone.isnot(None),
            func.length(func.trim(Customer.phone)) >= 7,
        )
    elif has_phone is False:
        query = query.filter(
            or_(
                Customer.phone.is_(None),
                func.length(func.trim(Customer.phone)) < 7,
            )
        )

    clean_search = search.strip() if search and search.strip() else None
    prefix_rank = None

    if clean_search:
        lower_term = clean_search.lower()
        like_term = f"%{lower_term}%"
        digits_only = re.sub(r"\D", "", clean_search)

        conditions = [
            func.lower(func.coalesce(Customer.name, "")).like(like_term),
            func.lower(func.coalesce(Customer.phone, "")).like(like_term),
        ]

        if digits_only:
            conditions.append(func.coalesce(Customer.normalized_phone, "").like(f"%{digits_only}%"))
            # Also handle local leading '0' (e.g. searching '0772' matches '94772...')
            if digits_only.startswith("0") and len(digits_only) > 1:
                conditions.append(
                    func.coalesce(Customer.normalized_phone, "").like(f"%94{digits_only[1:]}%")
                )

        query = query.filter(or_(*conditions))

        prefix_rank = case(
            (func.lower(func.coalesce(Customer.name, "")).like(f"{lower_term}%"), 0),
            (func.lower(func.coalesce(Customer.phone, "")).like(f"{lower_term}%"), 1),
            else_=2,
        )

    total = query.count()
    total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
    safe_page = min(page, total_pages)
    offset = (safe_page - 1) * page_size

    order_clauses = []
    if prefix_rank is not None:
        order_clauses.append(prefix_rank.asc())
    order_clauses.extend([
        Customer.last_visit_at.desc().nullslast(),
        Customer.visit_count.desc(),
        Customer.id.desc(),
    ])

    items = query.order_by(*order_clauses).offset(offset).limit(page_size).all()

    return PaginatedCustomersResponse(
        items=items,
        total=total,
        page=safe_page,
        page_size=page_size,
        total_pages=total_pages,
        has_next=safe_page < total_pages,
        has_prev=safe_page > 1,
    )


@router.post("", response_model=CustomerResponse, status_code=status.HTTP_201_CREATED)
def create_or_upsert_customer(payload: CustomerCreate, db: Session = Depends(get_db)):
    clean_name = payload.name.strip() if payload.name and payload.name.strip() else None
    clean_phone = payload.phone.strip() if payload.phone and payload.phone.strip() else None
    if not clean_name and not clean_phone:
        raise HTTPException(
            status_code=400,
            detail="Please provide at least a customer name or phone number.",
        )

    customer = upsert_customer(
        db=db,
        name=clean_name,
        phone=clean_phone,
        notes=payload.notes,
        increment_visit=False,
    )
    db.commit()
    db.refresh(customer)
    return customer


@router.patch("/{customer_id}", response_model=CustomerResponse)
def update_customer(customer_id: int, payload: CustomerUpdate, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    if payload.name is not None:
        customer.name = payload.name.strip() or None
    if payload.phone is not None:
        clean_phone = payload.phone.strip() or None
        customer.phone = clean_phone
        customer.normalized_phone = normalize_customer_phone(clean_phone)
    if payload.notes is not None:
        customer.notes = payload.notes.strip() or None

    if not customer.name and not customer.phone:
        raise HTTPException(
            status_code=400,
            detail="Customer must have at least a name or phone number.",
        )

    customer.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(customer)
    return customer


@router.delete("/{customer_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_customer(customer_id: int, db: Session = Depends(get_db)):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    db.delete(customer)
    db.commit()
    return None
