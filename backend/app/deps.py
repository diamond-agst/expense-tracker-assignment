from typing import Annotated

from fastapi import Depends, Header, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Account

DbSession = Annotated[Session, Depends(get_db)]


def get_current_account(
    db: DbSession,
    x_account_id: Annotated[str | None, Header()] = None,
) -> Account:
    """Определяет текущий аккаунт по заголовку X-Account-Id или отвечает 401."""
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Missing or invalid X-Account-Id header",
    )
    if x_account_id is None or not x_account_id.isascii() or not x_account_id.isdigit():
        raise unauthorized
    account = db.get(Account, int(x_account_id))
    if account is None:
        raise unauthorized
    return account


CurrentAccount = Annotated[Account, Depends(get_current_account)]
