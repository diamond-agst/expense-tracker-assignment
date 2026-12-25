#!/bin/sh
set -e

# БД уже здорова (depends_on: service_healthy), поэтому сразу: миграции -> seed -> сервер.
alembic upgrade head
python -m app.seed
exec uvicorn app.main:app --host 0.0.0.0 --port 8000
