"""Database connection manager for VAYRA (MongoDB via PyMongo with mongomock fallback)."""

from __future__ import annotations

import os
from typing import Any

from pymongo import MongoClient
from pymongo.database import Database

_client: Any = None
_db: Database | None = None
_using_mock: bool = False


def get_database() -> Database:
    """Return the active MongoDB database instance (real MongoDB or mongomock fallback)."""
    global _client, _db, _using_mock
    if _db is not None:
        return _db

    mongo_uri = os.environ.get("MONGO_URI", "mongodb://localhost:27017")
    db_name = os.environ.get("MONGO_DB", "vayra_db")
    force_mock = os.environ.get("VAYRA_USE_MOCK_DB", "").lower() in ("1", "true", "yes")

    if not force_mock:
        try:
            client = MongoClient(mongo_uri, serverSelectionTimeoutMS=1500)
            client.admin.command("ping")
            _client = client
            _db = client[db_name]
            _using_mock = False
            return _db
        except Exception:
            pass

    import mongomock

    _client = mongomock.MongoClient()
    _db = _client[db_name]
    _using_mock = True
    return _db


def is_using_mock_db() -> bool:
    """Return whether the database is running on the in-process mongomock engine."""
    get_database()
    return _using_mock


def reset_database_collections() -> None:
    """Clear all VAYRA collections for clean re-seeding or testing."""
    db = get_database()
    for name in [
        "users",
        "passengers",
        "groups",
        "quotations",
        "flights",
        "cabs",
        "proposed_changes",
        "notifications",
        "audit_logs",
    ]:
        db[name].delete_many({})
