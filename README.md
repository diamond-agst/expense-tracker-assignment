# Expense Tracker

Приложение для учёта расходов. Каждый аккаунт видит и изменяет только свои расходы.

**Стек:** FastAPI, SQLAlchemy 2, Alembic, Pydantic, MariaDB (InnoDB) · Next.js 15 (App Router), TypeScript, Ant Design 6 · Docker Compose.

## Запуск

Нужны только Docker и Docker Compose.

```bash
cp .env.example .env      # обязательно: без .env база не получит логин и пароль
docker compose up --build
```

| Сервис | Адрес |
| --- | --- |
| Frontend | http://localhost:3000 (например, http://localhost:3000/?account=2) |
| Swagger (OpenAPI) | http://localhost:8000/docs |

При старте backend дожидается готовности MariaDB, применяет миграции (`alembic upgrade head`), загружает начальные данные и запускает сервер. Начальные данные: 2 аккаунта и 5 расходов, загружаются только в пустую базу.

- Если порт 3000 или 8000 занят, поменяйте `FRONTEND_PORT` / `BACKEND_PORT` в `.env`. Адреса Swagger и примеров ниже изменятся соответственно.
- Остановка: `docker compose down`. Данные сохраняются в volume `db_data`; команда `docker compose down -v` удалит их.

## API

| Метод | Путь | Описание |
| --- | --- | --- |
| GET | `/api/accounts` | список аккаунтов (заголовок не нужен) |
| GET | `/api/expenses` | расходы текущего аккаунта, новые сверху |
| POST | `/api/expenses` | создать расход → `201` |
| GET / PUT / DELETE | `/api/expenses/{id}` | получить / изменить / удалить (`DELETE` → `204`) |

Авторизации нет, текущий аккаунт передаётся в заголовке `X-Account-Id` (допущение задания):

- заголовка нет, значение не число или аккаунт не существует → **401**;
- расход другого аккаунта (GET/PUT/DELETE) → **404**, как будто его нет;
- ошибки валидации (пустой vendor, `amount <= 0`, неверная дата и т. п.) → **422**;
- `account_id` берётся только из заголовка; если передать его в теле запроса, он игнорируется.

Создать расход:

```bash
curl -X POST http://localhost:8000/api/expenses \
  -H "X-Account-Id: 1" \
  -H "Content-Type: application/json" \
  -d '{"date": "2026-12-20", "vendor": "Home Depot", "amount": "45.90", "note": "paint"}'
```

Ответ `201`: `{"id": 6, "account_id": 1, "date": "2026-12-20", "vendor": "Home Depot", "amount": "45.90", "note": "paint"}`. Значение `id` зависит от данных в базе.

Список расходов: `curl -H "X-Account-Id: 1" http://localhost:8000/api/expenses`

## Frontend

- Выбранный аккаунт хранится только в URL (`?account=`), поэтому работают обновление страницы и кнопка «Назад». Без параметра открывается первый аккаунт, для несуществующего показывается сообщение «Account not found».
- Есть состояния загрузки, пустого списка и ошибки API с кнопкой Retry.
- Форма добавления:
  - ошибки показываются у полей, включая ошибки 422 от API;
  - при ошибке введённые данные сохраняются, после успешного создания форма очищается;
  - повторная отправка заблокирована, пока идёт запрос.
- Удаление оптимистичное: строка исчезает сразу, а при ошибке API возвращается на место, и появляется сообщение.
- Список обновляется без перезагрузки страницы.
- Устаревшие ответы:
  - запрос списка отменяется через `AbortController` при смене аккаунта;
  - блок расходов рендерится с `key={accountId}`, поэтому данные и запоздалые ответы прошлого аккаунта не попадают на экран.

## Тесты

Тесты запускаются отдельно от приложения.

**Backend** (pytest + ruff) — в Docker, Python на машине не нужен:

```bash
docker compose run --rm --no-deps backend sh -c "ruff check . && ruff format --check . && python -m pytest -v"
```

Тесты не трогают MariaDB. `tests/conftest.py` подменяет `DATABASE_URL` на временный файл SQLite и создаёт таблицы той же миграцией Alembic, что и в проде.

**Frontend** (Vitest + Testing Library) — нужен Node.js 22.12+ или 24:

```bash
cd frontend
npm ci
npm test            # тесты
npm run typecheck   # TypeScript
npm run lint        # ESLint
npm run build       # production-сборка
```

## Структура

```
backend/
  app/
    main.py          # FastAPI-приложение
    database.py      # подключение к БД (DATABASE_URL)
    models.py        # таблицы accounts, expenses
    schemas.py       # Pydantic-схемы и валидация
    deps.py          # X-Account-Id → текущий аккаунт или 401
    routers/         # accounts.py, expenses.py
    seed.py          # начальные данные
  alembic/versions/  # миграция
  tests/             # pytest
  entrypoint.sh      # миграции → seed → uvicorn
frontend/
  src/app/           # layout, провайдер темы Ant Design, страница
  src/components/    # ExpenseTracker, AccountExpenses, ExpenseForm, ExpenseTable
  src/hooks/         # useExpenses: загрузка, создание, удаление
  src/lib/           # API-клиент, типы, форматирование, тема
  tests/             # Vitest
docker-compose.yml   # db, backend, frontend
```

## Решения и ограничения

- Деньги хранятся как `DECIMAL(12,2)`, в Python это `Decimal`. В JSON сумма передаётся строкой (`"1250.00"`), frontend не переводит её в float.
- Браузер обращается к `/api/*` на том же адресе, а Next.js проксирует запросы в backend, поэтому CORS не нужен. Адрес backend задаётся при сборке frontend (`BACKEND_URL` в `docker-compose.yml`).
- Изменение расхода (`PUT`) есть только в API, в интерфейсе его нет. Пагинации и логина нет.
- `X-Account-Id` не является защитой: любой клиент может подставить чужой id. Это допущение задания.
