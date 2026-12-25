"""Начальные данные. Запуск: python -m app.seed (безопасно запускать повторно)."""

import datetime as dt
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import Account, Expense

ACCOUNTS = [
    (1, "Oak Street LLC"),
    (2, "Riverside Homes LLC"),
]

EXPENSES = [
    (1, 1, dt.date(2026, 11, 5), "Acme Plumbing", Decimal("1250.00")),
    (2, 1, dt.date(2026, 11, 10), "City Electric", Decimal("320.45")),
    (3, 1, dt.date(2026, 11, 15), "GreenLawn Care", Decimal("480.00")),
    (4, 2, dt.date(2026, 11, 20), "SafeHome Insurance", Decimal("2100.00")),
    (5, 2, dt.date(2026, 12, 1), "City Electric", Decimal("298.10")),
]


def seed(db: Session) -> bool:
    """Загружает данные только при первом запуске (пока нет ни одного аккаунта).

    Так повторный запуск не создаёт дубликатов и не возвращает расходы,
    которые пользователь уже удалил. Возвращает True, если данные были добавлены.
    """
    if db.scalar(select(func.count()).select_from(Account)):
        return False
    db.add_all(Account(id=id_, name=name) for id_, name in ACCOUNTS)
    db.flush()  # аккаунты должны попасть в БД раньше расходов (внешний ключ)
    db.add_all(
        Expense(id=id_, account_id=account_id, date=date, vendor=vendor, amount=amount)
        for id_, account_id, date, vendor, amount in EXPENSES
    )
    db.commit()
    return True


if __name__ == "__main__":
    with SessionLocal() as session:
        print("Seed applied" if seed(session) else "Seed skipped: data already exists")
