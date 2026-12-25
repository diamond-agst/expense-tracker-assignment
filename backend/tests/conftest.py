import os
import tempfile
from pathlib import Path

# ВАЖНО: переменная должна быть выставлена ДО импорта app.*, иначе приложение
# подключится к настоящей базе. Тесты работают только с временным файлом SQLite.
_tmp_dir = tempfile.mkdtemp(prefix="expense-tests-")
os.environ["DATABASE_URL"] = f"sqlite:///{Path(_tmp_dir) / 'test.db'}"

import pytest  # noqa: E402
from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import delete, event  # noqa: E402

from app.database import SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Account, Expense  # noqa: E402
from app.seed import seed  # noqa: E402

assert engine.dialect.name == "sqlite", "Tests must never run against the main database"


@event.listens_for(engine, "connect")
def enable_sqlite_foreign_keys(dbapi_connection, _record):
    # В SQLite внешние ключи выключены по умолчанию, включаем их, как в InnoDB.
    dbapi_connection.execute("PRAGMA foreign_keys=ON")


@pytest.fixture(scope="session", autouse=True)
def migrated_db():
    """Создаём таблицы той же миграцией Alembic, что и в проде (не create_all)."""
    command.upgrade(Config(str(Path(__file__).parent.parent / "alembic.ini")), "head")
    yield
    engine.dispose()


@pytest.fixture(autouse=True)
def fresh_data(migrated_db):
    """Перед каждым тестом: чистые таблицы + начальные данные."""
    with SessionLocal() as db:
        db.execute(delete(Expense))
        db.execute(delete(Account))
        db.commit()
        seed(db)
    yield


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def acc1():
    return {"X-Account-Id": "1"}


@pytest.fixture
def acc2():
    return {"X-Account-Id": "2"}


@pytest.fixture
def db():
    with SessionLocal() as session:
        yield session
