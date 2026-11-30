"""VAYRA FastAPI application entrypoint."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .db import is_using_mock_db
from .matching import HAS_ORTOOLS
from .routes import airline_routes, auth_routes, passenger_routes
from .seed import seed_demo_data


@asynccontextmanager
async def lifespan(app: FastAPI):
    seed_demo_data(force=False)
    yield


app = FastAPI(
    title="VAYRA — Together, We Fly (Simulated Prototype)",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_routes.router)
app.include_router(passenger_routes.router)
app.include_router(airline_routes.router)


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "app": "VAYRA – Together, We Fly",
        "simulated": True,
        "db_mode": "mongomock (MongoDB-compatible)" if is_using_mock_db() else "mongodb",
        "ortools_enabled": HAS_ORTOOLS,
    }
