from fastapi import APIRouter, HTTPException, Response, status
from sqlalchemy import select

from app.deps import CurrentAccount, DbSession
from app.models import Expense
from app.schemas import ExpenseIn, ExpenseOut

router = APIRouter(prefix="/api/expenses", tags=["expenses"])


def get_own_expense(db: DbSession, account_id: int, expense_id: int) -> Expense:
    """Ищет расход ТОЛЬКО среди расходов текущего аккаунта. Чужой расход = «не найден» (404)."""
    expense = db.scalar(
        select(Expense).where(Expense.id == expense_id, Expense.account_id == account_id)
    )
    if expense is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Expense not found")
    return expense


@router.get("", response_model=list[ExpenseOut])
def list_expenses(db: DbSession, account: CurrentAccount):
    query = (
        select(Expense)
        .where(Expense.account_id == account.id)
        .order_by(Expense.date.desc(), Expense.id.desc())
    )
    return db.scalars(query).all()


@router.post("", response_model=ExpenseOut, status_code=status.HTTP_201_CREATED)
def create_expense(payload: ExpenseIn, db: DbSession, account: CurrentAccount):
    expense = Expense(**payload.model_dump(), account_id=account.id)
    db.add(expense)
    db.commit()
    return expense


@router.get("/{expense_id}", response_model=ExpenseOut)
def get_expense(expense_id: int, db: DbSession, account: CurrentAccount):
    return get_own_expense(db, account.id, expense_id)


@router.put("/{expense_id}", response_model=ExpenseOut)
def update_expense(expense_id: int, payload: ExpenseIn, db: DbSession, account: CurrentAccount):
    expense = get_own_expense(db, account.id, expense_id)
    for field, value in payload.model_dump().items():
        setattr(expense, field, value)
    db.commit()
    return expense


@router.delete("/{expense_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_expense(expense_id: int, db: DbSession, account: CurrentAccount):
    expense = get_own_expense(db, account.id, expense_id)
    db.delete(expense)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
