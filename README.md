# Expense Tracker

Небольшое приложение для учёта расходов: каждый аккаунт видит и меняет только свои данные.
Стек: FastAPI + SQLAlchemy 2 + Alembic + MariaDB (InnoDB), Next.js (App Router) + TypeScript + Mantine, Docker Compose.

## Требования

Только Docker с Docker Compose. Python, Node и MariaDB на машине не нужны.

## Запуск

```bash
cp .env.example .env
docker compose up --build
```

При старте backend ждёт healthcheck базы, выполняет `alembic upgrade head`, загружает начальные данные (`python -m app.seed`) и запускает сервер.

| Что | Адрес |
| --- | --- |
| Frontend | http://localhost:3000 (например, http://localhost:3000/?account=2) |
| Swagger (OpenAPI) | http://localhost:8000/docs |

Если порт занят, поменяйте `BACKEND_PORT` / `FRONTEND_PORT` в `.env`.
Остановка: `docker compose down` (данные остаются в named volume `db_data`). **Не** используйте `-v`, если хотите сохранить данные.

## Тесты и проверки

Всё запускается в контейнере backend, ничего устанавливать не нужно. Тесты используют временную SQLite-базу (таблицы создаются теми же миграциями Alembic) и **не трогают** основную БД; в `conftest.py` стоит assert, что движок — SQLite.

```bash
# backend: pytest + ruff
docker compose run --rm --no-deps -e DATABASE_URL=sqlite:////tmp/t.db backend sh -c "ruff check . && ruff format --check . && python -m pytest -v"

# frontend (нужен Node 20+ на машине разработчика)
cd frontend && npm ci
npm test            # vitest: URL, гонки запросов, форма, optimistic rollback
npm run typecheck   # tsc
npm run lint
npm run build
```

## Структура проекта

```
backend/
  app/
    main.py          # создание FastAPI-приложения, подключение роутеров
    config.py        # настройки из переменных окружения (DATABASE_URL)
    database.py      # engine, сессия, Base
    models.py        # таблицы accounts, expenses (SQLAlchemy 2)
    schemas.py       # Pydantic-схемы запросов/ответов и валидация
    deps.py          # зависимость get_current_account (X-Account-Id -> 401)
    routers/         # accounts.py, expenses.py
    seed.py          # начальные данные (идемпотентно)
  alembic/versions/  # миграция, создающая таблицы
  tests/             # pytest
  entrypoint.sh      # alembic upgrade head -> seed -> uvicorn
frontend/
  src/app/           # layout, страница
  src/components/    # ExpenseTracker (страница), ExpenseForm, ExpenseTable
  src/hooks/useExpenses.ts  # загрузка, отмена запросов, create, optimistic delete
  src/lib/           # api-клиент, типы, форматирование
  tests/             # vitest
docker-compose.yml   # db, backend, frontend
```

## Как работает X-Account-Id

Логина нет. Вместо него frontend отправляет заголовок `X-Account-Id: <id>` во все запросы к `/api/expenses` (упрощённая замена авторизации, только для тестового задания).

- Заголовка нет, он не число или аккаунта не существует → **401**.
- Все запросы к расходам фильтруются по `account_id` текущего аккаунта. Чужой расход при GET/PUT/DELETE → **404** (как будто его нет).
- При создании `account_id` берётся только из заголовка; поле `account_id` в теле игнорируется (в схеме его нет).
- `GET /api/accounts` заголовок не требует.

Пример:

```bash
curl -H "X-Account-Id: 1" http://localhost:8000/api/expenses
```

## Переменные окружения

| Переменная | Назначение |
| --- | --- |
| `MARIADB_DATABASE`, `MARIADB_USER`, `MARIADB_PASSWORD`, `MARIADB_ROOT_PASSWORD` | настройки MariaDB; backend собирает из них `DATABASE_URL` |
| `BACKEND_PORT` (8000), `FRONTEND_PORT` (3000) | порты на хосте |
| `DATABASE_URL` | задаётся в compose для backend; в тестах — временная SQLite |

`.env.example` лежит в репозитории, настоящий `.env` исключён через `.gitignore`.

## Решения и ограничения

- Деньги: `DECIMAL(12,2)` в БД, `Decimal` в Python, в JSON сумма — строка (`"1250.00"`); на фронтенде float не используется. Не больше двух знаков после запятой.
- Vendor обрезается по краям и не может быть пустым; amount > 0 (ошибки → 422).
- Seed загружает данные только если в БД ещё нет аккаунтов. Поэтому повтор не создаёт дубликатов и не «воскрешает» удалённые пользователем расходы.
- Браузер ходит на `/api/*` того же origin, Next.js проксирует их в backend (`rewrites`), поэтому CORS не нужен. Адрес backend зашивается при сборке (`BACKEND_URL`).
- Выбранный аккаунт — только в URL (`?account=`). Без параметра открывается первый аккаунт (`router.replace`).
- Гонки: каждый запрос списка имеет `AbortController`, ответы для другого аккаунта игнорируются, а данные в состоянии привязаны к `accountId`.
- Образ backend содержит dev-зависимости (pytest, ruff), чтобы запускать тесты без Python на хосте.
- Редактирование расходов есть только в API (`PUT`), в UI не реализовано. Пагинации, логина и CI нет.
- Заголовок `X-Account-Id` не защищает данные — любой может подставить чужой id. Это допущение задания.
