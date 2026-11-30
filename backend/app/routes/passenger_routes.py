"""Restricted Passenger Portal endpoints with strict ownership & privacy enforcement."""

from __future__ import annotations

import secrets
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from ..auth import create_notification, log_audit, now_iso, require_passenger
from ..db import get_database
from ..matching import compute_passenger_compatibility
from ..models import PassengerProposalResponse, PassengerRegistrationRequest
from pydantic import BaseModel
from typing import Literal


class QuotationDecisionBody(BaseModel):
    decision: Literal["accept", "decline"]
    passenger_id: str | None = None
from ..seed import rebuild_cabs, recompute_group_counts

router = APIRouter(prefix="/api/passenger", tags=["passenger"])


def _owned_passenger_ids(db: Any, user: dict[str, Any]) -> list[str]:
    """Return all passenger booking IDs owned by the logged-in passenger."""
    query = {"$or": [{"passenger_id": user["passenger_id"]}, {"owner_user_id": user["user_id"]}]}
    docs = list(db["passengers"].find(query, {"_id": 0, "passenger_id": 1}))
    return [d["passenger_id"] for d in docs]


def _assert_owns_booking(db: Any, user: dict[str, Any], passenger_id: str) -> dict[str, Any]:
    booking = db["passengers"].find_one({"passenger_id": passenger_id}, {"_id": 0})
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")
    is_owner = (
        booking["passenger_id"] == user.get("passenger_id")
        or booking.get("owner_user_id") == user.get("user_id")
    )
    if not is_owner:
        raise HTTPException(
            status_code=403,
            detail="Access denied: you cannot view or modify another passenger's booking.",
        )
    return booking


@router.get("/trips")
def get_my_trips(user: dict[str, Any] = Depends(require_passenger)):
    db = get_database()
    owned_ids = _owned_passenger_ids(db, user)
    bookings = list(db["passengers"].find({"passenger_id": {"$in": owned_ids}}, {"_id": 0}))

    groups_map = {g["group_id"]: g for g in db["groups"].find({}, {"_id": 0})}
    flights_map = {f["flight_id"]: f for f in db["flights"].find({}, {"_id": 0})}
    quotes_map = {q["group_id"]: q for q in db["quotations"].find({"status": {"$ne": "Withdrawn (Simulated)"}}, {"_id": 0})}
    cabs = list(db["cabs"].find({}, {"_id": 0}))

    trips: list[dict[str, Any]] = []
    for b in bookings:
        gid = b.get("group_id")
        grp = groups_map.get(gid) if gid else None
        flt = flights_map.get(b.get("flight_id") or (grp.get("flight_id") if grp else ""))
        quote = quotes_map.get(gid) if gid else None

        # Strictly sanitised group summary (no personal details of other passengers)
        group_summary = None
        if grp:
            group_summary = {
                "group_id": grp["group_id"],
                "origin": grp["origin"],
                "destination": grp["destination"],
                "travel_date": grp["travel_date"],
                "time_preference": grp["time_preference"],
                "interested_count": grp["interested_count"],
                "max_group_size": grp["max_group_size"],
                "min_group_size": grp["min_group_size"],
                "feasibility": grp["feasibility"],
                "status": grp["status"],
                "release_reason": grp.get("release_reason"),
            }

        # Strictly sanitised quotation (never expose other passengers' acceptances)
        quote_summary = None
        if quote:
            pid = b["passenger_id"]
            if pid in quote.get("accepted_by", []):
                my_response = "Accepted"
            elif pid in quote.get("declined_by", []):
                my_response = "Declined"
            else:
                my_response = "Pending Your Response"
            quote_summary = {
                "quotation_id": quote["quotation_id"],
                "group_id": quote["group_id"],
                "airline": quote["airline"],
                "fare_per_seat": quote["fare_per_seat"],
                "validity_hours": quote["validity_hours"],
                "deposit_deadline": quote["deposit_deadline"],
                "group_rules": quote["group_rules"],
                "status": quote["status"],
                "my_response": my_response,
                "simulated": True,
            }

        # Strictly anonymised shared cab info ("Rider 1", "Rider 2", etc.)
        cab_summary = None
        for cab in cabs:
            rider_idx = next(
                (idx for idx, r in enumerate(cab.get("riders", [])) if r["passenger_id"] == b["passenger_id"]),
                None,
            )
            if rider_idx is not None:
                anonymised_riders = [
                    {
                        "label": f"Rider {i + 1}" + (" (You)" if i == rider_idx else ""),
                        "arrival_time": r["arrival_time"],
                        "travellers_count": r["travellers_count"],
                    }
                    for i, r in enumerate(cab.get("riders", []))
                ]
                cab_summary = {
                    "cab_id": cab["cab_id"],
                    "airport": cab["airport"],
                    "arrival_date": cab["arrival_date"],
                    "zone": cab["zone"],
                    "pickup_window": cab["pickup_window"],
                    "vehicle_type": cab["vehicle_type"],
                    "cost_per_person": cab["cost_per_person"],
                    "status": cab["status"],
                    "riders": anonymised_riders,
                    "simulated": True,
                }
                break

        trips.append(
            {
                "booking": b,
                "group": group_summary,
                "flight": flt,
                "quotation": quote_summary,
                "shared_cab": cab_summary,
            }
        )

    return {"simulated": True, "trips": trips}


@router.get("/booking/{passenger_id}")
def get_single_booking(passenger_id: str, user: dict[str, Any] = Depends(require_passenger)):
    """Explicit ID-based lookup to verify backend ownership enforcement (returns 403 for other IDs)."""
    booking = _assert_owns_booking(get_database(), user, passenger_id)
    return {"booking": booking}


@router.post("/register")
def register_trip(payload: PassengerRegistrationRequest, user: dict[str, Any] = Depends(require_passenger)):
    db = get_database()
    origin = payload.origin.strip().upper()[:3]
    destination = payload.destination.strip().upper()[:3]

    # Find best compatible active group on same route & date window
    groups = list(db["groups"].find({"origin": origin, "destination": destination, "status": {"$nin": ["Cancelled", "Released"]}}, {"_id": 0}))
    candidate_pax = {
        "origin": origin,
        "destination": destination,
        "travel_date": payload.travel_date,
        "time_preference": payload.time_preference,
        "flexible_dates": payload.flexible_dates,
        "budget": payload.budget,
    }
    best_group = None
    best_score = -1
    for g in groups:
        comp = compute_passenger_compatibility(candidate_pax, g)
        if comp["compatible"] and comp["score"] > best_score:
            best_group = g
            best_score = comp["score"]

    new_pid = f"PAX-{secrets.token_hex(3).upper()}"
    stage = "Matched" if best_group else "Interested"
    flight_id = best_group["flight_id"] if best_group else None

    doc = {
        "passenger_id": new_pid,
        "owner_user_id": user["user_id"],
        "name": payload.name.strip(),
        "email": payload.email.strip(),
        "phone": payload.phone.strip(),
        "origin": origin,
        "destination": destination,
        "travel_date": payload.travel_date,
        "time_preference": payload.time_preference,
        "flexible_dates": payload.flexible_dates,
        "budget": payload.budget,
        "travellers_count": payload.travellers_count,
        "final_destination": payload.final_destination.strip(),
        "cab_required": payload.cab_required,
        "luggage_count": payload.luggage_count,
        "group_id": best_group["group_id"] if best_group else None,
        "flight_id": flight_id,
        "stage": stage,
        "cancelled_by": None,
        "created_at": now_iso(),
    }
    db["passengers"].insert_one(doc)
    recompute_group_counts(db)

    create_notification(
        passenger_id=user["passenger_id"],
        title="Travel Registration Saved (Simulated)",
        message=(
            f"Registered {origin} → {destination} for {payload.travel_date}. "
            + (f"Matched to anonymous group {best_group['group_id']}." if best_group else "Added to route matching pool.")
        ),
        category="success",
    )
    log_audit(
        role="passenger",
        user_name=user["name"],
        action="PASSENGER_REGISTER_TRIP",
        details=f"Registered {new_pid} on {origin}→{destination} ({payload.travel_date}), stage={stage}.",
        target_id=new_pid,
    )

    doc.pop("_id", None)
    return {
        "simulated": True,
        "message": "Travel registration saved (simulated).",
        "booking": doc,
        "matched_group_id": best_group["group_id"] if best_group else None,
    }


@router.get("/groups")
def find_anonymous_groups(
    origin: str | None = None,
    destination: str | None = None,
    user: dict[str, Any] = Depends(require_passenger),
):
    """
    Return groups on the passenger's route in strictly anonymous aggregate form.
    Never exposes any passenger names, phones, emails, budgets, or personal details.
    """
    db = get_database()
    owned_ids = _owned_passenger_ids(db, user)
    my_bookings = list(db["passengers"].find({"passenger_id": {"$in": owned_ids}}, {"_id": 0, "origin": 1, "destination": 1}))

    if origin and destination:
        route_filters = [{"origin": origin.upper(), "destination": destination.upper()}]
    else:
        route_filters = [{"origin": b["origin"], "destination": b["destination"]} for b in my_bookings]

    query: dict[str, Any] = {"$or": route_filters} if route_filters else {}
    groups = list(db["groups"].find(query, {"_id": 0}))

    anonymous_groups = [
        {
            "group_id": g["group_id"],
            "origin": g["origin"],
            "destination": g["destination"],
            "travel_date": g["travel_date"],
            "time_preference": g["time_preference"],
            "interested_count": g["interested_count"],
            "max_group_size": g["max_group_size"],
            "min_group_size": g["min_group_size"],
            "aggregate_label": f"{g['interested_count']} of {g['max_group_size']} passengers interested",
            "status": g["status"],
            "feasibility": g["feasibility"],
        }
        for g in groups
    ]
    return {"simulated": True, "anonymous": True, "groups": anonymous_groups}


@router.post("/quotations/{quotation_id}/respond")
def respond_to_quotation(
    quotation_id: str,
    payload: QuotationDecisionBody,
    user: dict[str, Any] = Depends(require_passenger),
):
    decision = payload.decision
    db = get_database()
    target_pid = payload.passenger_id or user["passenger_id"]
    booking = _assert_owns_booking(db, user, target_pid)

    quote = db["quotations"].find_one({"quotation_id": quotation_id}, {"_id": 0})
    if not quote:
        raise HTTPException(status_code=404, detail="Quotation not found.")
    if booking.get("group_id") != quote["group_id"]:
        raise HTTPException(status_code=403, detail="Access denied: quotation does not belong to your travel group.")

    if decision == "accept":
        db["quotations"].update_one(
            {"quotation_id": quotation_id},
            {"$addToSet": {"accepted_by": target_pid}, "$pull": {"declined_by": target_pid}},
        )
        db["passengers"].update_one({"passenger_id": target_pid}, {"$set": {"stage": "Confirmed"}})
        new_stage = "Confirmed"
    else:
        db["quotations"].update_one(
            {"quotation_id": quotation_id},
            {"$addToSet": {"declined_by": target_pid}, "$pull": {"accepted_by": target_pid}},
        )
        db["passengers"].update_one({"passenger_id": target_pid}, {"$set": {"stage": "Interested"}})
        new_stage = "Interested"

    recompute_group_counts(db)
    rebuild_cabs(db)

    create_notification(
        passenger_id=user["passenger_id"],
        title=f"Quotation {decision.title()}ed (Simulated)",
        message=f"You {decision}ed simulated quote {quotation_id} for group {quote['group_id']}. Booking status: {new_stage}.",
        category="success" if decision == "accept" else "info",
    )
    log_audit(
        role="passenger",
        user_name=user["name"],
        action=f"QUOTATION_{decision.upper()}",
        details=f"Passenger {target_pid} {decision}ed quotation {quotation_id}.",
        target_id=quotation_id,
    )
    return {"ok": True, "stage": new_stage, "quotation_id": quotation_id}


@router.post("/bookings/{passenger_id}/cancel")
def cancel_own_booking(passenger_id: str, user: dict[str, Any] = Depends(require_passenger)):
    db = get_database()
    booking = _assert_owns_booking(db, user, passenger_id)
    if booking.get("stage") == "Cancelled":
        return {"ok": True, "message": "Booking is already cancelled."}

    db["passengers"].update_one(
        {"passenger_id": passenger_id},
        {"$set": {"stage": "Cancelled", "cancelled_by": f"Passenger ({user['name']})"}},
    )
    recompute_group_counts(db)
    rebuild_cabs(db)

    create_notification(
        passenger_id=user["passenger_id"],
        title="Booking Cancelled (Simulated)",
        message=f"Your booking {passenger_id} ({booking['origin']} → {booking['destination']}) was cancelled by you.",
        category="warning",
    )
    log_audit(
        role="passenger",
        user_name=user["name"],
        action="PASSENGER_CANCEL_OWN_BOOKING",
        details=f"Cancelled own booking {passenger_id} (recorded cancelled_by={user['name']}).",
        target_id=passenger_id,
    )
    return {"ok": True, "passenger_id": passenger_id, "stage": "Cancelled", "cancelled_by": user["name"]}


@router.get("/proposals")
def list_my_proposals(user: dict[str, Any] = Depends(require_passenger)):
    db = get_database()
    owned_ids = _owned_passenger_ids(db, user)
    proposals = list(
        db["proposed_changes"].find(
            {
                "passenger_id": {"$in": owned_ids},
                "airline_status": "approved",
            },
            {"_id": 0, "passenger_name": 0},
        )
    )
    return {"simulated": True, "proposals": proposals}


@router.post("/proposals/{proposal_id}/respond")
def respond_to_proposal(
    proposal_id: str,
    payload: PassengerProposalResponse,
    user: dict[str, Any] = Depends(require_passenger),
):
    db = get_database()
    prop = db["proposed_changes"].find_one({"proposal_id": proposal_id}, {"_id": 0})
    if not prop:
        raise HTTPException(status_code=404, detail="Proposed change not found.")

    owned_ids = _owned_passenger_ids(db, user)
    if prop["passenger_id"] not in owned_ids:
        raise HTTPException(status_code=403, detail="Access denied: this proposal belongs to another passenger.")
    if prop["airline_status"] != "approved":
        raise HTTPException(status_code=400, detail="Proposal has not been approved by Demo Airways yet.")

    db["proposed_changes"].update_one(
        {"proposal_id": proposal_id},
        {"$set": {"passenger_status": payload.decision, "responded_at": now_iso()}},
    )

    # Apply passenger-accepted change cleanly
    if payload.decision == "accepted":
        pv = prop.get("proposed_value", {})
        if prop["change_type"] in ("Group Merge", "Group Merge Option", "Waitlist Promotion") and (pv.get("to_group_id") or pv.get("target_group_id")):
            target_gid = pv.get("to_group_id") or pv.get("target_group_id")
            target_grp = db["groups"].find_one({"group_id": target_gid}, {"_id": 0})
            if target_grp:
                db["passengers"].update_one(
                    {"passenger_id": prop["passenger_id"]},
                    {
                        "$set": {
                            "group_id": target_gid,
                            "travel_date": target_grp["travel_date"],
                            "flight_id": target_grp["flight_id"],
                            "stage": "Matched" if prop["change_type"] == "Waitlist Promotion" else "Confirmed",
                        }
                    },
                )
        elif prop["change_type"] in ("Date Shift", "Alternative Date / Window Extension") and (pv.get("new_date") or pv.get("alternative_date")):
            new_date = pv.get("new_date") or pv.get("alternative_date")
            db["passengers"].update_one(
                {"passenger_id": prop["passenger_id"]},
                {"$set": {"travel_date": new_date}},
            )
        recompute_group_counts(db)
        rebuild_cabs(db)

    create_notification(
        passenger_id=user["passenger_id"],
        title=f"Proposed Change {payload.decision.title()}",
        message=f"You {payload.decision} the proposed change: {prop['title']}.",
        category="success" if payload.decision == "accepted" else "info",
    )
    log_audit(
        role="passenger",
        user_name=user["name"],
        action=f"PROPOSAL_{payload.decision.upper()}",
        details=f"Passenger {prop['passenger_id']} {payload.decision} proposal {proposal_id} ({prop['change_type']}).",
        target_id=proposal_id,
    )
    return {"ok": True, "proposal_id": proposal_id, "passenger_status": payload.decision}


@router.get("/cabs")
def get_my_cab(user: dict[str, Any] = Depends(require_passenger)):
    """Return only the logged-in passenger's shared cab, strictly anonymised as Rider 1, Rider 2."""
    db = get_database()
    owned_ids = _owned_passenger_ids(db, user)
    cabs = list(db["cabs"].find({}, {"_id": 0}))
    my_cabs: list[dict[str, Any]] = []

    for cab in cabs:
        matched_indices = [i for i, r in enumerate(cab.get("riders", [])) if r["passenger_id"] in owned_ids]
        if matched_indices:
            anonymised_riders = [
                {
                    "label": f"Rider {i + 1}" + (" (You)" if i in matched_indices else ""),
                    "arrival_time": r["arrival_time"],
                    "travellers_count": r["travellers_count"],
                }
                for i, r in enumerate(cab.get("riders", []))
            ]
            my_cabs.append(
                {
                    "cab_id": cab["cab_id"],
                    "airport": cab["airport"],
                    "arrival_date": cab["arrival_date"],
                    "zone": cab["zone"],
                    "pickup_window": cab["pickup_window"],
                    "vehicle_type": cab["vehicle_type"],
                    "cost_per_person": cab["cost_per_person"],
                    "status": cab["status"],
                    "riders": anonymised_riders,
                    "simulated": True,
                }
            )
    return {"simulated": True, "anonymised": True, "cabs": my_cabs}


@router.get("/notifications")
def get_my_notifications(user: dict[str, Any] = Depends(require_passenger)):
    db = get_database()
    owned_ids = _owned_passenger_ids(db, user)
    items = list(
        db["notifications"]
        .find({"passenger_id": {"$in": owned_ids}}, {"_id": 0})
        .sort("created_at", -1)
    )
    return {"notifications": items}
