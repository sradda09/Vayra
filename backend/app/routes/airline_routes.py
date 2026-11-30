"""Full-management Airline Portal endpoints (Demo Airways only; 403 for passengers)."""

from __future__ import annotations

import secrets
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from ..auth import create_notification, log_audit, now_iso, require_airline
from ..db import get_database
from ..matching import HAS_ORTOOLS, run_smart_matching
from ..models import (
    AirlineProposalDecision,
    CabConfirmRequest,
    DemoStatusChangeRequest,
    FlightUpdateRequest,
    GroupMinSizeUpdate,
    GroupReleaseRequest,
    QuotationCreateRequest,
    QuotationEditRequest,
    RecoveryRunRequest,
)
from ..recovery import simulate_recovery
from ..seed import generate_forty_passenger_scenario, rebuild_cabs, recompute_group_counts, seed_demo_data

router = APIRouter(prefix="/api/airline", tags=["airline"])


@router.get("/dashboard")
def airline_dashboard(user: dict[str, Any] = Depends(require_airline)):
    db = get_database()
    passengers = list(db["passengers"].find({}, {"_id": 0}))
    groups = list(db["groups"].find({}, {"_id": 0}))
    quotations = list(db["quotations"].find({}, {"_id": 0}))
    cabs = list(db["cabs"].find({}, {"_id": 0}))
    proposals = list(db["proposed_changes"].find({}, {"_id": 0}))

    active_pax = [p for p in passengers if p.get("stage") != "Cancelled"]
    confirmed_seats = sum(p.get("travellers_count", 1) for p in active_pax if p.get("stage") == "Confirmed")
    interested_seats = sum(p.get("travellers_count", 1) for p in active_pax)

    # Demand by route & date
    demand_map: dict[tuple[str, str], dict[str, Any]] = {}
    for p in active_pax:
        key = (f"{p['origin']} → {p['destination']}", p["travel_date"])
        if key not in demand_map:
            demand_map[key] = {"route": key[0], "date": key[1], "passengers": 0, "seats": 0, "confirmed_seats": 0}
        demand_map[key]["passengers"] += 1
        demand_map[key]["seats"] += p.get("travellers_count", 1)
        if p.get("stage") == "Confirmed":
            demand_map[key]["confirmed_seats"] += p.get("travellers_count", 1)

    # Groups by status
    status_counts: dict[str, int] = {}
    for g in groups:
        st = g.get("status", "Forming")
        status_counts[st] = status_counts.get(st, 0) + 1

    smart_match = run_smart_matching(passengers, groups)

    return {
        "simulated": True,
        "airline": "Demo Airways",
        "stats": {
            "total_passengers": len(passengers),
            "active_seats": interested_seats,
            "confirmed_seats": confirmed_seats,
            "active_groups": len(groups),
            "active_quotations": len([q for q in quotations if "Withdrawn" not in q.get("status", "")]),
            "shared_cabs": len(cabs),
            "pending_proposals": len([pr for pr in proposals if pr["airline_status"] == "Pending Airline Approval"]),
            "ortools_enabled": HAS_ORTOOLS,
        },
        "demand_by_route": sorted(demand_map.values(), key=lambda x: (x["date"], x["route"])),
        "groups_by_status": [{"status": k, "count": v} for k, v in status_counts.items()],
        "smart_matching": smart_match,
    }


@router.get("/groups")
def list_groups(user: dict[str, Any] = Depends(require_airline)):
    db = get_database()
    groups = list(db["groups"].find({}, {"_id": 0}))
    passengers = list(db["passengers"].find({}, {"_id": 0}))
    enriched = []
    for g in groups:
        manifest = [p for p in passengers if p.get("group_id") == g["group_id"]]
        enriched.append({**g, "manifest": manifest})
    return {"simulated": True, "groups": enriched}


@router.patch("/groups/{group_id}/min-size")
def update_min_group_size(
    group_id: str,
    payload: GroupMinSizeUpdate,
    user: dict[str, Any] = Depends(require_airline),
):
    db = get_database()
    grp = db["groups"].find_one({"group_id": group_id}, {"_id": 0})
    if not grp:
        raise HTTPException(status_code=404, detail="Group not found.")

    db["groups"].update_one({"group_id": group_id}, {"$set": {"min_group_size": payload.min_group_size}})
    recompute_group_counts(db)
    log_audit(
        role="airline",
        user_name=user["name"],
        action="UPDATE_MIN_GROUP_SIZE",
        details=f"Updated {group_id} min_group_size from {grp['min_group_size']} to {payload.min_group_size}.",
        target_id=group_id,
    )
    updated = db["groups"].find_one({"group_id": group_id}, {"_id": 0})
    return {"ok": True, "group": updated}


@router.post("/groups/{group_id}/release")
def release_or_cancel_group(
    group_id: str,
    payload: GroupReleaseRequest,
    user: dict[str, Any] = Depends(require_airline),
):
    db = get_database()
    grp = db["groups"].find_one({"group_id": group_id}, {"_id": 0})
    if not grp:
        raise HTTPException(status_code=404, detail="Group not found.")

    new_status = "Released" if payload.action == "release" else "Cancelled"
    db["groups"].update_one(
        {"group_id": group_id},
        {"$set": {"status": new_status, "feasibility": new_status, "release_reason": payload.reason}},
    )

    affected = list(db["passengers"].find({"group_id": group_id, "stage": {"$ne": "Cancelled"}}, {"_id": 0}))
    for pax in affected:
        if payload.action == "cancel":
            db["passengers"].update_one(
                {"passenger_id": pax["passenger_id"]},
                {"$set": {"stage": "Cancelled", "cancelled_by": f"Demo Airways ({user['name']}): {payload.reason}"}},
            )
        create_notification(
            passenger_id=pax["passenger_id"],
            title=f"Group {group_id} {new_status} by Demo Airways",
            message=f"Demo Airways {new_status.lower()} group {group_id}. Reason: {payload.reason}",
            category="warning",
        )

    recompute_group_counts(db)
    rebuild_cabs(db)
    log_audit(
        role="airline",
        user_name=user["name"],
        action=f"GROUP_{new_status.upper()}",
        details=f"{new_status} group {group_id}. Reason: {payload.reason}. Notified {len(affected)} passenger(s).",
        target_id=group_id,
    )
    return {"ok": True, "group_id": group_id, "status": new_status, "notified_passengers": len(affected)}


@router.get("/quotations")
def list_quotations(user: dict[str, Any] = Depends(require_airline)):
    db = get_database()
    quotations = list(db["quotations"].find({}, {"_id": 0}))
    passengers = {p["passenger_id"]: p for p in db["passengers"].find({}, {"_id": 0})}
    groups = {g["group_id"]: g for g in db["groups"].find({}, {"_id": 0})}

    enriched = []
    for q in quotations:
        grp = groups.get(q["group_id"], {})
        accepted_names = [passengers[pid]["name"] for pid in q.get("accepted_by", []) if pid in passengers]
        declined_names = [passengers[pid]["name"] for pid in q.get("declined_by", []) if pid in passengers]
        enriched.append(
            {
                **q,
                "route": f"{grp.get('origin', '')} → {grp.get('destination', '')}",
                "travel_date": grp.get("travel_date"),
                "accepted_passengers": accepted_names,
                "declined_passengers": declined_names,
                "simulated": True,
            }
        )
    return {"simulated": True, "quotations": enriched}


@router.post("/quotations")
def create_quotation(payload: QuotationCreateRequest, user: dict[str, Any] = Depends(require_airline)):
    db = get_database()
    grp = db["groups"].find_one({"group_id": payload.group_id}, {"_id": 0})
    if not grp:
        raise HTTPException(status_code=404, detail="Group not found.")

    qid = f"QT-{secrets.token_hex(3).upper()}"
    doc = {
        "quotation_id": qid,
        "group_id": payload.group_id,
        "airline": "Demo Airways",
        "fare_per_seat": payload.fare_per_seat,
        "validity_hours": payload.validity_hours,
        "deposit_deadline": payload.deposit_deadline,
        "group_rules": payload.group_rules,
        "status": "Active (Simulated)",
        "accepted_by": [],
        "declined_by": [],
        "created_at": now_iso(),
    }
    db["quotations"].insert_one(doc)

    # Advance Matched/Feasible passengers in this group to Quotation Received & notify
    group_pax = list(db["passengers"].find({"group_id": payload.group_id, "stage": {"$ne": "Cancelled"}}, {"_id": 0}))
    for pax in group_pax:
        if pax["stage"] in ("Interested", "Matched", "Feasible"):
            db["passengers"].update_one({"passenger_id": pax["passenger_id"]}, {"$set": {"stage": "Quotation Received"}})
        create_notification(
            passenger_id=pax["passenger_id"],
            title="New Simulated Group Quotation Available",
            message=f"Demo Airways issued simulated quote {qid} at ₹{payload.fare_per_seat:,}/seat for {payload.group_id}.",
            category="action",
        )

    log_audit(
        role="airline",
        user_name=user["name"],
        action="CREATE_QUOTATION_SIMULATED",
        details=f"Created simulated quote {qid} for {payload.group_id} at ₹{payload.fare_per_seat:,}/seat.",
        target_id=qid,
    )
    doc.pop("_id", None)
    return {"ok": True, "simulated": True, "quotation": doc}


@router.patch("/quotations/{quotation_id}")
def edit_quotation(
    quotation_id: str,
    payload: QuotationEditRequest,
    user: dict[str, Any] = Depends(require_airline),
):
    db = get_database()
    q = db["quotations"].find_one({"quotation_id": quotation_id}, {"_id": 0})
    if not q:
        raise HTTPException(status_code=404, detail="Quotation not found.")

    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if updates:
        db["quotations"].update_one({"quotation_id": quotation_id}, {"$set": updates})

    log_audit(
        role="airline",
        user_name=user["name"],
        action="EDIT_QUOTATION_SIMULATED",
        details=f"Updated simulated quote {quotation_id}: {updates}.",
        target_id=quotation_id,
    )
    updated = db["quotations"].find_one({"quotation_id": quotation_id}, {"_id": 0})
    return {"ok": True, "quotation": updated}


@router.post("/quotations/{quotation_id}/withdraw")
def withdraw_quotation(quotation_id: str, user: dict[str, Any] = Depends(require_airline)):
    db = get_database()
    q = db["quotations"].find_one({"quotation_id": quotation_id}, {"_id": 0})
    if not q:
        raise HTTPException(status_code=404, detail="Quotation not found.")

    db["quotations"].update_one({"quotation_id": quotation_id}, {"$set": {"status": "Withdrawn (Simulated)"}})
    log_audit(
        role="airline",
        user_name=user["name"],
        action="WITHDRAW_QUOTATION_SIMULATED",
        details=f"Withdrew simulated quote {quotation_id} for {q['group_id']}.",
        target_id=quotation_id,
    )
    return {"ok": True, "quotation_id": quotation_id, "status": "Withdrawn (Simulated)"}


@router.get("/flights")
def list_flights(user: dict[str, Any] = Depends(require_airline)):
    db = get_database()
    flights = list(db["flights"].find({}, {"_id": 0}))
    passengers = list(db["passengers"].find({"stage": {"$ne": "Cancelled"}}, {"_id": 0}))
    enriched = []
    for f in flights:
        affected = [p for p in passengers if p.get("flight_id") == f["flight_id"]]
        enriched.append({**f, "affected_passengers": affected, "affected_count": len(affected)})
    return {"simulated": True, "flights": enriched}


@router.patch("/flights/{flight_id}")
def update_flight(
    flight_id: str,
    payload: FlightUpdateRequest,
    user: dict[str, Any] = Depends(require_airline),
):
    db = get_database()
    flt = db["flights"].find_one({"flight_id": flight_id}, {"_id": 0})
    if not flt:
        raise HTTPException(status_code=404, detail="Flight not found.")

    updates: dict[str, Any] = {"delay_minutes": payload.delay_minutes}
    if payload.scheduled_arrival:
        updates["scheduled_arrival"] = payload.scheduled_arrival
    if payload.scheduled_departure:
        updates["scheduled_departure"] = payload.scheduled_departure
    updates["status"] = f"Delayed +{payload.delay_minutes}m (Simulated)" if payload.delay_minutes > 0 else "On Time (Simulated)"

    db["flights"].update_one({"flight_id": flight_id}, {"$set": updates})
    rebuild_cabs(db)

    affected = list(db["passengers"].find({"flight_id": flight_id, "stage": {"$ne": "Cancelled"}}, {"_id": 0}))
    log_audit(
        role="airline",
        user_name=user["name"],
        action="FLIGHT_SCHEDULE_UPDATE",
        details=f"Updated {flt['flight_number']} (delay={payload.delay_minutes}m, reason={payload.reason}); {len(affected)} passenger(s) impacted.",
        target_id=flight_id,
    )
    updated = db["flights"].find_one({"flight_id": flight_id}, {"_id": 0})
    return {"ok": True, "flight": updated, "affected_passengers": affected}


@router.get("/recovery")
def get_recovery_state(user: dict[str, Any] = Depends(require_airline)):
    db = get_database()
    groups = list(db["groups"].find({}, {"_id": 0}))
    passengers = list(db["passengers"].find({}, {"_id": 0}))
    flights = list(db["flights"].find({}, {"_id": 0}))
    proposals = list(db["proposed_changes"].find({}, {"_id": 0}).sort("created_at", -1))
    return {
        "simulated": True,
        "groups": groups,
        "passengers": passengers,
        "flights": flights,
        "proposals": proposals,
    }


@router.post("/recovery/run")
def run_recovery_engine(payload: RecoveryRunRequest, user: dict[str, Any] = Depends(require_airline)):
    db = get_database()
    try:
        result = simulate_recovery(
            db=db,
            scenario=payload.scenario,
            group_id=payload.group_id,
            passenger_ids=payload.passenger_ids,
            flight_id=payload.flight_id,
            delay_minutes=payload.delay_minutes,
            extend_window_days=payload.extend_window_days,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    log_audit(
        role="airline",
        user_name=user["name"],
        action="RUN_RECOVERY_ENGINE",
        details=f"Ran Dynamic Recovery Engine for scenario '{payload.scenario}', generated {len(result['proposals'])} proposal(s).",
        target_id=payload.group_id or payload.flight_id,
    )
    return {"ok": True, "simulated": True, "result": result}


@router.post("/recovery/proposals/{proposal_id}/decide")
def decide_proposal(
    proposal_id: str,
    payload: AirlineProposalDecision,
    user: dict[str, Any] = Depends(require_airline),
):
    db = get_database()
    prop = db["proposed_changes"].find_one({"proposal_id": proposal_id}, {"_id": 0})
    if not prop:
        raise HTTPException(status_code=404, detail="Proposal not found.")

    if payload.decision == "approved":
        db["proposed_changes"].update_one(
            {"proposal_id": proposal_id},
            {
                "$set": {
                    "airline_status": "approved",
                    "passenger_status": "pending",
                    "airline_note": payload.note,
                    "decided_at": now_iso(),
                }
            },
        )
        create_notification(
            passenger_id=prop["passenger_id"],
            title=f"Action Needed: {prop['change_type']} Proposed",
            message=f"Demo Airways approved a recovery proposal for your trip: {prop['title']}. Please accept or reject in My Trips.",
            category="action",
        )
    else:
        db["proposed_changes"].update_one(
            {"proposal_id": proposal_id},
            {
                "$set": {
                    "airline_status": "rejected",
                    "passenger_status": "not_sent",
                    "airline_note": payload.note,
                    "decided_at": now_iso(),
                }
            },
        )

    log_audit(
        role="airline",
        user_name=user["name"],
        action=f"AIRLINE_PROPOSAL_{payload.decision.upper()}",
        details=f"Airline {payload.decision} recovery proposal {proposal_id} for {prop['passenger_name']}.",
        target_id=proposal_id,
    )
    updated = db["proposed_changes"].find_one({"proposal_id": proposal_id}, {"_id": 0})
    return {"ok": True, "proposal": updated}


@router.get("/cabs")
def list_cabs_airline(user: dict[str, Any] = Depends(require_airline)):
    db = get_database()
    cabs = list(db["cabs"].find({}, {"_id": 0}))
    return {"simulated": True, "cabs": cabs}


@router.post("/cabs/match")
def find_shared_rides(user: dict[str, Any] = Depends(require_airline)):
    db = get_database()
    cabs = rebuild_cabs(db)
    log_audit(
        role="airline",
        user_name=user["name"],
        action="FIND_SHARED_RIDES",
        details=f"Recalculated shared airport cab assignments: {len(cabs)} ride group(s) generated.",
        target_id=None,
    )
    return {"ok": True, "simulated": True, "cabs": cabs}


@router.post("/cabs/confirm")
def confirm_cab_demo(payload: CabConfirmRequest, user: dict[str, Any] = Depends(require_airline)):
    db = get_database()
    cab = db["cabs"].find_one({"cab_id": payload.cab_id}, {"_id": 0})
    if not cab:
        raise HTTPException(status_code=404, detail="Shared cab ride not found.")

    db["cabs"].update_one({"cab_id": payload.cab_id}, {"$set": {"status": "Confirmed (Demo)"}})
    for rider in cab.get("riders", []):
        create_notification(
            passenger_id=rider["passenger_id"],
            title="Shared Airport Ride Confirmed (Demo)",
            message=f"Your shared airport ride {cab['cab_id']} ({cab['vehicle_type']}, pickup {cab['pickup_window']}) is confirmed.",
            category="success",
        )

    log_audit(
        role="airline",
        user_name=user["name"],
        action="CONFIRM_RIDE_DEMO",
        details=f"Confirmed shared cab {payload.cab_id} ({cab['vehicle_type']}) for {cab['occupied_seats']} rider seat(s).",
        target_id=payload.cab_id,
    )
    updated = db["cabs"].find_one({"cab_id": payload.cab_id}, {"_id": 0})
    return {"ok": True, "cab": updated}


@router.get("/audit-log")
def get_audit_log(user: dict[str, Any] = Depends(require_airline)):
    db = get_database()
    logs = list(db["audit_logs"].find({}, {"_id": 0}).sort("timestamp", -1))
    return {"simulated": True, "logs": logs}


# --- Demo Mode Controls (Airline Portal Only) ---


@router.post("/demo/load-sample-passengers")
def demo_load_sample_passengers(user: dict[str, Any] = Depends(require_airline)):
    db = get_database()
    samples = [
        ("Riya Sengupta", "DEL", "BLR", "2026-12-15", "Morning", 5700, "Koramangala 1st Block"),
        ("Karan Oberoi", "DEL", "BLR", "2026-12-15", "Morning", 5500, "Indiranagar 12th Main"),
        ("Zoya Khan", "BOM", "GOI", "2026-12-18", "Afternoon", 4300, "Panjim Miramar"),
        ("Pranav Joshi", "BOM", "GOI", "2026-12-18", "Afternoon", 4100, "Calangute Circle"),
    ]
    created = []
    for idx, (name, orig, dest, dt, tpref, budget, area) in enumerate(samples):
        pid = f"PAX-DEMO-{secrets.token_hex(2).upper()}"
        grp = db["groups"].find_one({"origin": orig, "destination": dest}, {"_id": 0})
        doc = {
            "passenger_id": pid,
            "name": name,
            "email": f"{name.lower().replace(' ', '.')}@sim.vayra",
            "phone": f"+91-98765-40{100 + idx}",
            "origin": orig,
            "destination": dest,
            "travel_date": dt,
            "time_preference": tpref,
            "flexible_dates": True,
            "budget": budget,
            "travellers_count": 1,
            "final_destination": area,
            "cab_required": True,
            "luggage_count": 1,
            "group_id": grp["group_id"] if grp else None,
            "flight_id": grp["flight_id"] if grp else None,
            "stage": "Matched" if grp else "Interested",
            "cancelled_by": None,
            "created_at": now_iso(),
        }
        db["passengers"].insert_one(doc)
        created.append(pid)

    recompute_group_counts(db)
    rebuild_cabs(db)
    log_audit("airline", user["name"], "DEMO_LOAD_SAMPLE_PASSENGERS", f"Loaded {len(created)} simulated passengers.")
    return {"ok": True, "created_ids": created}


@router.post("/demo/create-group")
def demo_create_group(user: dict[str, Any] = Depends(require_airline)):
    db = get_database()
    gid = f"GRP-DEL-GOI-{secrets.token_hex(2).upper()}"
    fid = f"FLT-DA-{secrets.randbelow(900) + 100}"
    db["flights"].insert_one(
        {
            "flight_id": fid,
            "airline": "Demo Airways",
            "flight_number": fid.replace("FLT-", ""),
            "origin": "DEL",
            "destination": "GOI",
            "date": "2026-12-22",
            "scheduled_departure": "11:00",
            "scheduled_arrival": "13:35",
            "delay_minutes": 0,
            "status": "On Time (Simulated)",
        }
    )
    grp = {
        "group_id": gid,
        "origin": "DEL",
        "destination": "GOI",
        "travel_date": "2026-12-22",
        "time_preference": "Morning",
        "flight_id": fid,
        "min_group_size": 6,
        "max_group_size": 12,
        "target_fare": 5900,
        "interested_count": 0,
        "confirmed_count": 0,
        "feasibility": "Below Minimum",
        "status": "Forming",
        "release_reason": None,
    }
    db["groups"].insert_one(grp)
    log_audit("airline", user["name"], "DEMO_CREATE_GROUP", f"Created simulated travel group {gid} (DEL → GOI).", gid)
    grp.pop("_id", None)
    return {"ok": True, "group": grp}


@router.post("/demo/simulate-quotation")
def demo_simulate_quotation(group_id: str | None = None, user: dict[str, Any] = Depends(require_airline)):
    db = get_database()
    grp = db["groups"].find_one({"group_id": group_id} if group_id else {}, {"_id": 0})
    if not grp:
        raise HTTPException(status_code=404, detail="No group available to quote.")
    return create_quotation(
        QuotationCreateRequest(
            group_id=grp["group_id"],
            fare_per_seat=grp.get("target_fare", 4800),
            validity_hours=48,
            deposit_deadline="2026-12-12",
            group_rules="Demo Mode simulated group fare quote.",
        ),
        user=user,
    )


@router.post("/demo/change-status")
def demo_change_passenger_status(payload: DemoStatusChangeRequest, user: dict[str, Any] = Depends(require_airline)):
    db = get_database()
    pax = db["passengers"].find_one({"passenger_id": payload.passenger_id}, {"_id": 0})
    if not pax:
        raise HTTPException(status_code=404, detail="Passenger not found.")

    update_fields: dict[str, Any] = {"stage": payload.stage}
    if payload.stage == "Cancelled":
        update_fields["cancelled_by"] = f"Demo Mode ({user['name']})"

    db["passengers"].update_one({"passenger_id": payload.passenger_id}, {"$set": update_fields})
    recompute_group_counts(db)
    rebuild_cabs(db)
    log_audit(
        "airline",
        user["name"],
        "DEMO_CHANGE_PASSENGER_STATUS",
        f"Changed {payload.passenger_id} ({pax['name']}) stage to {payload.stage}.",
        payload.passenger_id,
    )
    return {"ok": True, "passenger_id": payload.passenger_id, "stage": payload.stage}


@router.post("/demo/forty-passenger-scenario")
def demo_forty_passenger_scenario(user: dict[str, Any] = Depends(require_airline)):
    db = get_database()
    summary = generate_forty_passenger_scenario(db)
    recovery = simulate_recovery(
        db=db,
        scenario="cancellation",
        group_id="GRP-DEL-BLR-01",
        passenger_ids=summary["cancelled_ids"],
    )
    log_audit(
        "airline",
        user["name"],
        "DEMO_40_PASSENGER_SCENARIO",
        f"Loaded 40 simulated passengers, triggered 5 cancellations, ran recovery & rebuilt {summary['cabs_assigned']} shared cabs.",
    )
    return {"ok": True, "simulated": True, "summary": summary, "recovery": recovery}


@router.post("/demo/reset")
def demo_reset(user: dict[str, Any] = Depends(require_airline)):
    seed_demo_data(force=True)
    log_audit("airline", user["name"], "DEMO_RESET", "Reset all simulated VAYRA demo data to initial baseline.")
    return {"ok": True, "message": "Demo data reset to initial seeded state."}
