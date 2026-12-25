from decimal import Decimal

from app.models import Expense

NEW_EXPENSE = {"date": "2026-12-10", "vendor": "Home Depot", "amount": "99.99", "note": "paint"}


def test_create_expense_appears_in_list(client, acc1):
    response = client.post("/api/expenses", json=NEW_EXPENSE, headers=acc1)
    assert response.status_code == 201
    created = response.json()
    assert created["account_id"] == 1
    assert created["amount"] == "99.99"

    listed = client.get("/api/expenses", headers=acc1).json()
    assert created["id"] in [e["id"] for e in listed]


def test_list_is_sorted_newest_first(client, acc1):
    dates = [e["date"] for e in client.get("/api/expenses", headers=acc1).json()]
    assert dates == sorted(dates, reverse=True)


def test_list_contains_only_own_expenses(client, acc1, acc2):
    ids1 = {e["id"] for e in client.get("/api/expenses", headers=acc1).json()}
    ids2 = {e["id"] for e in client.get("/api/expenses", headers=acc2).json()}
    assert ids1 == {1, 2, 3}
    assert ids2 == {4, 5}


def test_get_foreign_expense_returns_404(client, acc1):
    assert client.get("/api/expenses/4", headers=acc1).status_code == 404
    assert client.get("/api/expenses/1", headers=acc1).status_code == 200


def test_update_foreign_expense_returns_404_and_keeps_record(client, acc1, acc2, db):
    response = client.put("/api/expenses/4", json=NEW_EXPENSE, headers=acc1)
    assert response.status_code == 404

    unchanged = client.get("/api/expenses/4", headers=acc2).json()
    assert unchanged["vendor"] == "SafeHome Insurance"
    assert unchanged["amount"] == "2100.00"


def test_delete_foreign_expense_returns_404_and_keeps_record(client, acc1, db):
    assert client.delete("/api/expenses/4", headers=acc1).status_code == 404
    assert db.get(Expense, 4) is not None


def test_update_own_expense(client, acc1):
    response = client.put("/api/expenses/1", json=NEW_EXPENSE, headers=acc1)
    assert response.status_code == 200
    assert response.json()["vendor"] == "Home Depot"
    assert client.get("/api/expenses/1", headers=acc1).json()["amount"] == "99.99"


def test_delete_own_expense(client, acc1):
    assert client.delete("/api/expenses/1", headers=acc1).status_code == 204
    assert client.get("/api/expenses/1", headers=acc1).status_code == 404


def test_negative_amount_returns_422(client, acc1):
    body = {**NEW_EXPENSE, "amount": "-5"}
    assert client.post("/api/expenses", json=body, headers=acc1).status_code == 422


def test_zero_amount_returns_422(client, acc1):
    body = {**NEW_EXPENSE, "amount": 0}
    assert client.post("/api/expenses", json=body, headers=acc1).status_code == 422


def test_blank_vendor_returns_422(client, acc1):
    body = {**NEW_EXPENSE, "vendor": "   "}
    assert client.post("/api/expenses", json=body, headers=acc1).status_code == 422


def test_too_many_decimals_returns_422(client, acc1):
    body = {**NEW_EXPENSE, "amount": "1.999"}
    assert client.post("/api/expenses", json=body, headers=acc1).status_code == 422


def test_update_with_invalid_data_returns_422(client, acc1):
    body = {**NEW_EXPENSE, "amount": "-1"}
    assert client.put("/api/expenses/1", json=body, headers=acc1).status_code == 422


def test_vendor_is_trimmed(client, acc1):
    body = {**NEW_EXPENSE, "vendor": "  Acme  "}
    assert client.post("/api/expenses", json=body, headers=acc1).json()["vendor"] == "Acme"


def test_missing_account_header_returns_401(client):
    assert client.get("/api/expenses").status_code == 401
    assert client.post("/api/expenses", json=NEW_EXPENSE).status_code == 401
    assert client.get("/api/expenses/1").status_code == 401
    assert client.put("/api/expenses/1", json=NEW_EXPENSE).status_code == 401
    assert client.delete("/api/expenses/1").status_code == 401


def test_unknown_or_malformed_account_header_returns_401(client):
    for value in ["999", "abc", "", "-1", "1.5", "1 OR 1=1"]:
        response = client.get("/api/expenses", headers={"X-Account-Id": value})
        assert response.status_code == 401, value


def test_accounts_endpoint_needs_no_header(client):
    response = client.get("/api/accounts")
    assert response.status_code == 200
    assert response.json() == [
        {"id": 1, "name": "Oak Street LLC"},
        {"id": 2, "name": "Riverside Homes LLC"},
    ]


def test_cannot_create_expense_for_other_account_via_body(client, acc1, acc2):
    body = {**NEW_EXPENSE, "account_id": 2}
    response = client.post("/api/expenses", json=body, headers=acc1)
    assert response.status_code == 201
    assert response.json()["account_id"] == 1

    ids2 = [e["id"] for e in client.get("/api/expenses", headers=acc2).json()]
    assert response.json()["id"] not in ids2


def test_cannot_move_expense_to_other_account_via_put(client, acc1, db):
    body = {**NEW_EXPENSE, "account_id": 2}
    assert client.put("/api/expenses/1", json=body, headers=acc1).status_code == 200
    assert db.get(Expense, 1).account_id == 1


def test_amount_is_stored_as_decimal(client, acc1, db):
    client.post("/api/expenses", json={**NEW_EXPENSE, "amount": "0.10"}, headers=acc1)
    saved = db.query(Expense).filter(Expense.vendor == "Home Depot").one()
    assert saved.amount == Decimal("0.10")
