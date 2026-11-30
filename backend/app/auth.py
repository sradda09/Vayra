"""Simulated session authentication and strict backend RBAC / ownership guards."""

from __future__ import annotations

import secrets
from datetime import datetime, timezone
from typing import Any

from fastapi import Depends, Header, HTTPException

from .db import get_database

# In-memory simulated session store: token -> user summary
_sessions: dict[str, dict[str, Any]] = {}


def now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def create_session(user: dict[str, Any]) -> str:
    token = secrets.token_urlsafe(24)
    _sessions[token] = {
        "user_id": user["user_id"],
        "name": user["name"],
        "email": user["email"],
        "role": user["role"],
        "airline_name": user.get("airline_name"),
        "passenger_id": user.get("passenger_id"),
    }
    return token


def revoke_session(token: str) -> None:
    _sessions.pop(token, None)


def clear_all_sessions() -> None:
    _sessions.clear()


def get_current_user(x_session_token: str | None = Header(default=None)) -> dict[str, Any]:
    if not x_session_token or x_session_token not in _sessions:
        raise HTTPException(status_code=401, detail="Not authenticated. Please sign in (simulated session).")
    return _sessions[x_session_token]


def require_passenger(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    if user.get("role") != "passenger":
        raise HTTPException(
            status_code=403,
            detail="Access denied: this endpoint is restricted to Passenger accounts.",
        )
    return user


def require_airline(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    if user.get("role") != "airline":
        raise HTTPException(
            status_code=403,
            detail="Access denied: this endpoint is restricted to Demo Airways Airline operators.",
        )
    return user


def log_audit(role: str, user_name: str, action: str, details: str, target_id: str | None = None) -> None:
    db = get_database()
    db["audit_logs"].insert_one(
        {
            "log_id": f"LOG-{secrets.token_hex(4).upper()}",
            "timestamp": now_iso(),
            "role": role,
            "user": user_name,
            "action": action,
            "details": details,
            "target_id": target_id,
        }
    )


def create_notification(passenger_id: str, title: str, message: str, category: str = "info") -> None:
    db = get_database()
    db["notifications"].insert_one(
        {
            "notification_id": f"NTF-{secrets.token_hex(4).upper()}",
            "passenger_id": passenger_id,
            "title": title,
            "message": message,
            "category": category,
            "read": False,
            "created_at": now_iso(),
        }
    )
