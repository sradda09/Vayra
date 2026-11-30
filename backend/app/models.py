"""Pydantic schemas and domain constants for VAYRA."""

from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field

COMMITMENT_STAGES = [
    "Interested",
    "Matched",
    "Feasible",
    "Quotation Received",
    "Accepted",
    "Confirmed",
]

RECOVERY_STEP_ORDER = ["waitlist", "shift_date", "merge", "split", "release"]


class LoginRequest(BaseModel):
    email: str
    password: str
    role: Literal["passenger", "airline"]


class PassengerRegistrationRequest(BaseModel):
    name: str = Field(..., min_length=2)
    email: str = Field(..., min_length=3)
    phone: str = Field(..., min_length=5)
    origin: str = Field(..., min_length=3)
    destination: str = Field(..., min_length=3)
    travel_date: str
    time_preference: Literal["Morning", "Afternoon", "Evening", "Night"] = "Morning"
    flexible_dates: bool = True
    budget: int = Field(..., gt=0)
    travellers_count: int = Field(1, ge=1, le=9)
    final_destination: str = Field(..., min_length=2)
    cab_required: bool = True
    luggage_count: int = Field(1, ge=0, le=6)


class QuotationCreateRequest(BaseModel):
    group_id: str
    fare_per_seat: int = Field(..., gt=0)
    validity_hours: int = Field(48, ge=1, le=720)
    deposit_deadline: str
    group_rules: str = "Simulated group fare: minimum commitment threshold must remain met prior to ticketing."


class QuotationEditRequest(BaseModel):
    fare_per_seat: Optional[int] = Field(None, gt=0)
    validity_hours: Optional[int] = Field(None, ge=1, le=720)
    deposit_deadline: Optional[str] = None
    group_rules: Optional[str] = None


class GroupMinSizeUpdate(BaseModel):
    min_group_size: int = Field(..., ge=2, le=50)


class GroupReleaseRequest(BaseModel):
    reason: str = Field(..., min_length=5)
    action: Literal["release", "cancel"] = "release"


class FlightUpdateRequest(BaseModel):
    scheduled_arrival: Optional[str] = None
    scheduled_departure: Optional[str] = None
    delay_minutes: int = Field(0, ge=0, le=720)
    reason: str = "Operational schedule adjustment (simulated)"


class RecoveryRunRequest(BaseModel):
    scenario: Literal["cancellation", "flight_delay", "insufficient_size"]
    group_id: Optional[str] = None
    passenger_ids: list[str] = Field(default_factory=list)
    flight_id: Optional[str] = None
    delay_minutes: int = Field(0, ge=0, le=720)
    extend_window_days: int = Field(2, ge=1, le=7)


class AirlineProposalDecision(BaseModel):
    decision: Literal["approved", "rejected"]
    note: Optional[str] = None


class PassengerProposalResponse(BaseModel):
    decision: Literal["accepted", "rejected"]


class CabConfirmRequest(BaseModel):
    cab_id: str


class DemoStatusChangeRequest(BaseModel):
    passenger_id: str
    stage: Literal[
        "Interested",
        "Matched",
        "Feasible",
        "Quotation Received",
        "Accepted",
        "Confirmed",
        "Waitlisted",
        "Cancelled",
    ]
