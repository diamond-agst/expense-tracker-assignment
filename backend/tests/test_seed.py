from sqlalchemy import func, select

from app.models import Account, Expense
from app.seed import seed


def test_seed_loaded_expected_data(db):
    assert db.scalar(select(func.count()).select_from(Account)) == 2
    assert db.scalar(select(func.count()).select_from(Expense)) == 5


def test_repeated_seed_creates_no_duplicates(db):
    assert seed(db) is False
    assert seed(db) is False
    assert db.scalar(select(func.count()).select_from(Account)) == 2
    assert db.scalar(select(func.count()).select_from(Expense)) == 5
