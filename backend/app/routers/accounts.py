from fastapi import APIRouter
from sqlalchemy import select

from app.deps import DbSession
from app.models import Account
from app.schemas import AccountOut

router = APIRouter(prefix="/api/accounts", tags=["accounts"])


@router.get("", response_model=list[AccountOut])
def list_accounts(db: DbSession):
    return db.scalars(select(Account).order_by(Account.id)).all()
