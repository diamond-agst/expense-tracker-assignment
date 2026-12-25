from fastapi import FastAPI

from app.routers import accounts, expenses

app = FastAPI(title="Expense Tracker API")
app.include_router(accounts.router)
app.include_router(expenses.router)
