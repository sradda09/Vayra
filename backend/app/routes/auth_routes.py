"""Authentication routes (simulated demo login & logout)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Header, HTTPException

from ..auth import create_session, get_current_user, log_audit, revoke_session
from ..db import get_database
from ..models import LoginRequest
from ..seed import DEMO_ACCOUNTS

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.get("/demo-accounts")
def list_demo_accounts(role: str | None = None):
    """Return simulated demo credentials (strictly for demo login screen)."""
    accounts = [
        {
            "name": acc["name"],
            "email": acc["email"],
            "password": acc["password"],
            "role": acc["role"],
            "airline_name": acc.get("airline_name"),
            "label": acc["label"],
        }
        for acc in DEMO_ACCOUNTS
        if role is None or acc["role"] == role
    ]
    return {"simulated": True, "accounts": accounts}


@router.post("/login")
def login(payload: LoginRequest):
    db = get_database()
    user = db["users"].find_one(
        {"email": payload.email.strip().lower(), "role": payload.role},
        {"_id": 0},
    )
    if not user or user["password"] != payload.password:
        raise HTTPException(status_code=401, detail="Invalid simulated demo credentials for this role.")

    token = create_session(user)
    log_audit(
        role=user["role"],
        user_name=user["name"],
        action="LOGIN_SIMULATED",
        details=f"Signed in as {user['role']} ({user['email']}).",
        target_id=user["user_id"],
    )
    return {
        "simulated": True,
        "token": token,
        "user": {
            "user_id": user["user_id"],
            "name": user["name"],
            "email": user["email"],
            "role": user["role"],
            "airline_name": user.get("airline_name"),
            "passenger_id": user.get("passenger_id"),
        },
    }


@router.post("/logout")
def logout(
    user: dict = Depends(get_current_user),
    x_session_token: str | None = Header(default=None),
):
    if x_session_token:
        revoke_session(x_session_token)
    log_audit(
        role=user["role"],
        user_name=user["name"],
        action="LOGOUT_SIMULATED",
        details=f"Signed out ({user['email']}).",
        target_id=user["user_id"],
    )
    return {"ok": True}


@router.get("/me")
def me(user: dict = Depends(get_current_user)):
    return {"user": user}
