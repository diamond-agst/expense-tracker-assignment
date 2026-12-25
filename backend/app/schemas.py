import datetime as dt
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_serializer

Vendor = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)]


class AccountOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str


class ExpenseIn(BaseModel):
    """Тело POST/PUT. Поля account_id здесь нет: лишние поля из тела игнорируются."""

    date: dt.date
    vendor: Vendor
    # Не больше DECIMAL(12, 2): 10 цифр до запятой и 2 после.
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] | None = None


class ExpenseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    account_id: int
    date: dt.date
    vendor: str
    amount: Decimal
    note: str | None

    @field_serializer("amount")
    def _amount_as_string(self, value: Decimal) -> str:
        # Деньги отдаём строкой с двумя знаками, чтобы JSON не превращал их в float.
        return f"{value:.2f}"
