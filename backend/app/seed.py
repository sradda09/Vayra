"""Seed data and Demo Mode scenario generators for VAYRA (all data strictly simulated)."""

from __future__ import annotations

import secrets
from typing import Any

from .auth import clear_all_sessions, now_iso
from .db import get_database, reset_database_collections
from .matching import match_shared_cabs

DEMO_ACCOUNTS = [
    {
        "user_id": "USR-PAX-101",
        "passenger_id": "PAX-101",
        "name": "Aarav Mehta",
        "email": "aarav.mehta@demo.vayra",
        "password": "pass123",
        "role": "passenger",
        "label": "Passenger 1 — Confirmed (DEL → BLR)",
    },
    {
        "user_id": "USR-PAX-102",
        "passenger_id": "PAX-102",
        "name": "Priya Nair",
        "email": "priya.nair@demo.vayra",
        "password": "pass123",
        "role": "passenger",
        "label": "Passenger 2 — Quote Pending (DEL → BLR)",
    },
    {
        "user_id": "USR-PAX-103",
        "passenger_id": "PAX-103",
        "name": "Rohan Kapoor",
        "email": "rohan.kapoor@demo.vayra",
        "password": "pass123",
        "role": "passenger",
        "label": "Passenger 3 — Group Forming (BOM → GOI)",
    },
    {
        "user_id": "USR-AIR-001",
        "passenger_id": None,
        "name": "Meera Rao (Operations Lead)",
        "email": "ops@demoairways.vayra",
        "password": "airline123",
        "role": "airline",
        "airline_name": "Demo Airways",
        "label": "Demo Airways Operator",
    },
]


def recompute_group_counts(db: Any) -> None:
    """Recalculate interested and confirmed seat counts and feasibility for every group."""
    passengers = list(db["passengers"].find({}, {"_id": 0}))
    groups = list(db["groups"].find({}, {"_id": 0}))
    for g in groups:
        gid = g["group_id"]
        active_pax = [p for p in passengers if p.get("group_id") == gid and p.get("stage") != "Cancelled"]
        interested = sum(p.get("travellers_count", 1) for p in active_pax)
        confirmed = sum(p.get("travellers_count", 1) for p in active_pax if p.get("stage") in ("Confirmed", "Accepted"))
        min_size = g.get("min_group_size", 6)
        feasible = interested >= min_size

        if g.get("status") in ("Cancelled", "Released"):
            new_status = g["status"]
        elif confirmed >= min_size:
            new_status = "Confirmed"
        elif feasible:
            new_status = "Feasible"
        else:
            new_status = "Forming"

        db["groups"].update_one(
            {"group_id": gid},
            {
                "$set": {
                    "interested_count": interested,
                    "confirmed_count": confirmed,
                    "feasibility": "Feasible" if feasible else "Below Minimum",
                    "status": new_status,
                }
            },
        )


def rebuild_cabs(db: Any) -> list[dict[str, Any]]:
    """Recalculate and persist shared airport cab assignments from current passengers and flights."""
    passengers = list(db["passengers"].find({}, {"_id": 0}))
    flights = list(db["flights"].find({}, {"_id": 0}))
    existing_cabs = list(db["cabs"].find({}, {"_id": 0}))
    cabs = match_shared_cabs(passengers, flights, existing_cabs)
    db["cabs"].delete_many({})
    if cabs:
        db["cabs"].insert_many([{**c} for c in cabs])
    return cabs


def seed_demo_data(force: bool = False, clear_sessions: bool = False) -> None:
    """Seed VAYRA collections with rich simulated data if empty (or when forced)."""
    db = get_database()
    if not force and db["users"].count_documents({}) > 0:
        return

    reset_database_collections()
    if clear_sessions:
        clear_all_sessions()

    db["users"].insert_many([{**u} for u in DEMO_ACCOUNTS])

    flights = [
        {
            "flight_id": "FLT-DA-204",
            "airline": "Demo Airways",
            "flight_number": "DA-204",
            "origin": "DEL",
            "destination": "BLR",
            "date": "2026-12-15",
            "scheduled_departure": "08:15",
            "scheduled_arrival": "11:05",
            "delay_minutes": 0,
            "status": "On Time (Simulated)",
        },
        {
            "flight_id": "FLT-DA-208",
            "airline": "Demo Airways",
            "flight_number": "DA-208",
            "origin": "DEL",
            "destination": "BLR",
            "date": "2026-12-16",
            "scheduled_departure": "09:30",
            "scheduled_arrival": "12:20",
            "delay_minutes": 0,
            "status": "On Time (Simulated)",
        },
        {
            "flight_id": "FLT-DA-318",
            "airline": "Demo Airways",
            "flight_number": "DA-318",
            "origin": "BOM",
            "destination": "GOI",
            "date": "2026-12-18",
            "scheduled_departure": "13:45",
            "scheduled_arrival": "15:05",
            "delay_minutes": 0,
            "status": "On Time (Simulated)",
        },
        {
            "flight_id": "FLT-DA-512",
            "airline": "Demo Airways",
            "flight_number": "DA-512",
            "origin": "BLR",
            "destination": "HYD",
            "date": "2026-12-20",
            "scheduled_departure": "17:10",
            "scheduled_arrival": "18:30",
            "delay_minutes": 0,
            "status": "On Time (Simulated)",
        },
    ]
    db["flights"].insert_many(flights)

    groups = [
        {
            "group_id": "GRP-DEL-BLR-01",
            "origin": "DEL",
            "destination": "BLR",
            "travel_date": "2026-12-15",
            "time_preference": "Morning",
            "flight_id": "FLT-DA-204",
            "min_group_size": 6,
            "max_group_size": 10,
            "target_fare": 5200,
            "interested_count": 7,
            "confirmed_count": 4,
            "feasibility": "Feasible",
            "status": "Feasible",
            "release_reason": None,
        },
        {
            "group_id": "GRP-DEL-BLR-03",
            "origin": "DEL",
            "destination": "BLR",
            "travel_date": "2026-12-16",
            "time_preference": "Morning",
            "flight_id": "FLT-DA-208",
            "min_group_size": 6,
            "max_group_size": 10,
            "target_fare": 5350,
            "interested_count": 5,
            "confirmed_count": 2,
            "feasibility": "Below Minimum",
            "status": "Forming",
            "release_reason": None,
        },
        {
            "group_id": "GRP-BOM-GOI-02",
            "origin": "BOM",
            "destination": "GOI",
            "travel_date": "2026-12-18",
            "time_preference": "Afternoon",
            "flight_id": "FLT-DA-318",
            "min_group_size": 6,
            "max_group_size": 10,
            "target_fare": 3800,
            "interested_count": 3,
            "confirmed_count": 1,
            "feasibility": "Below Minimum",
            "status": "Forming",
            "release_reason": None,
        },
        {
            "group_id": "GRP-BLR-HYD-04",
            "origin": "BLR",
            "destination": "HYD",
            "travel_date": "2026-12-20",
            "time_preference": "Evening",
            "flight_id": "FLT-DA-512",
            "min_group_size": 5,
            "max_group_size": 10,
            "target_fare": 3400,
            "interested_count": 6,
            "confirmed_count": 5,
            "feasibility": "Feasible",
            "status": "Confirmed",
            "release_reason": None,
        },
    ]
    db["groups"].insert_many(groups)

    passengers = [
        {
            "passenger_id": "PAX-101",
            "name": "Aarav Mehta",
            "email": "aarav.mehta@demo.vayra",
            "phone": "+91-98110-11001",
            "origin": "DEL",
            "destination": "BLR",
            "travel_date": "2026-12-15",
            "time_preference": "Morning",
            "flexible_dates": True,
            "budget": 5800,
            "travellers_count": 1,
            "final_destination": "Koramangala 4th Block",
            "cab_required": True,
            "luggage_count": 1,
            "group_id": "GRP-DEL-BLR-01",
            "flight_id": "FLT-DA-204",
            "stage": "Confirmed",
            "cancelled_by": None,
            "created_at": now_iso(),
        },
        {
            "passenger_id": "PAX-102",
            "name": "Priya Nair",
            "email": "priya.nair@demo.vayra",
            "phone": "+91-98110-11002",
            "origin": "DEL",
            "destination": "BLR",
            "travel_date": "2026-12-15",
            "time_preference": "Morning",
            "flexible_dates": True,
            "budget": 5500,
            "travellers_count": 1,
            "final_destination": "HSR Layout Sector 2",
            "cab_required": True,
            "luggage_count": 1,
            "group_id": "GRP-DEL-BLR-01",
            "flight_id": "FLT-DA-204",
            "stage": "Quotation Received",
            "cancelled_by": None,
            "created_at": now_iso(),
        },
        {
            "passenger_id": "PAX-103",
            "name": "Rohan Kapoor",
            "email": "rohan.kapoor@demo.vayra",
            "phone": "+91-98200-22003",
            "origin": "BOM",
            "destination": "GOI",
            "travel_date": "2026-12-18",
            "time_preference": "Afternoon",
            "flexible_dates": True,
            "budget": 4200,
            "travellers_count": 2,
            "final_destination": "Calangute Beach Road",
            "cab_required": True,
            "luggage_count": 2,
            "group_id": "GRP-BOM-GOI-02",
            "flight_id": "FLT-DA-318",
            "stage": "Matched",
            "cancelled_by": None,
            "created_at": now_iso(),
        },
        {
            "passenger_id": "PAX-104",
            "name": "Sneha Iyer",
            "email": "sneha.iyer@sim.vayra",
            "phone": "+91-98110-11004",
            "origin": "DEL",
            "destination": "BLR",
            "travel_date": "2026-12-15",
            "time_preference": "Morning",
            "flexible_dates": False,
            "budget": 5600,
            "travellers_count": 2,
            "final_destination": "Koramangala Inner Ring",
            "cab_required": True,
            "luggage_count": 2,
            "group_id": "GRP-DEL-BLR-01",
            "flight_id": "FLT-DA-204",
            "stage": "Confirmed",
            "cancelled_by": None,
            "created_at": now_iso(),
        },
        {
            "passenger_id": "PAX-105",
            "name": "Kabir Verma",
            "email": "kabir.verma@sim.vayra",
            "phone": "+91-98110-11005",
            "origin": "DEL",
            "destination": "BLR",
            "travel_date": "2026-12-15",
            "time_preference": "Morning",
            "flexible_dates": True,
            "budget": 5400,
            "travellers_count": 1,
            "final_destination": "Indiranagar 100ft Road",
            "cab_required": True,
            "luggage_count": 1,
            "group_id": "GRP-DEL-BLR-01",
            "flight_id": "FLT-DA-204",
            "stage": "Confirmed",
            "cancelled_by": None,
            "created_at": now_iso(),
        },
        {
            "passenger_id": "PAX-106",
            "name": "Ananya Sharma",
            "email": "ananya.sharma@sim.vayra",
            "phone": "+91-98110-11006",
            "origin": "DEL",
            "destination": "BLR",
            "travel_date": "2026-12-15",
            "time_preference": "Morning",
            "flexible_dates": True,
            "budget": 5900,
            "travellers_count": 2,
            "final_destination": "Whitefield ITPL",
            "cab_required": True,
            "luggage_count": 2,
            "group_id": "GRP-DEL-BLR-01",
            "flight_id": "FLT-DA-204",
            "stage": "Accepted",
            "cancelled_by": None,
            "created_at": now_iso(),
        },
        {
            "passenger_id": "PAX-107",
            "name": "Vikram Desai",
            "email": "vikram.desai@sim.vayra",
            "phone": "+91-98110-11007",
            "origin": "DEL",
            "destination": "BLR",
            "travel_date": "2026-12-16",
            "time_preference": "Morning",
            "flexible_dates": True,
            "budget": 5500,
            "travellers_count": 3,
            "final_destination": "Indiranagar HAL 2nd Stage",
            "cab_required": True,
            "luggage_count": 3,
            "group_id": "GRP-DEL-BLR-03",
            "flight_id": "FLT-DA-208",
            "stage": "Matched",
            "cancelled_by": None,
            "created_at": now_iso(),
        },
        {
            "passenger_id": "PAX-108",
            "name": "Neha Kulkarni",
            "email": "neha.kulkarni@sim.vayra",
            "phone": "+91-98110-11008",
            "origin": "DEL",
            "destination": "BLR",
            "travel_date": "2026-12-16",
            "time_preference": "Morning",
            "flexible_dates": True,
            "budget": 5400,
            "travellers_count": 2,
            "final_destination": "Koramangala 6th Block",
            "cab_required": True,
            "luggage_count": 2,
            "group_id": "GRP-DEL-BLR-03",
            "flight_id": "FLT-DA-208",
            "stage": "Confirmed",
            "cancelled_by": None,
            "created_at": now_iso(),
        },
        {
            "passenger_id": "PAX-109",
            "name": "Devika Menon",
            "email": "devika.menon@sim.vayra",
            "phone": "+91-98200-22009",
            "origin": "BOM",
            "destination": "GOI",
            "travel_date": "2026-12-18",
            "time_preference": "Afternoon",
            "flexible_dates": True,
            "budget": 4000,
            "travellers_count": 1,
            "final_destination": "Panjim Fontainhas",
            "cab_required": True,
            "luggage_count": 1,
            "group_id": "GRP-BOM-GOI-02",
            "flight_id": "FLT-DA-318",
            "stage": "Confirmed",
            "cancelled_by": None,
            "created_at": now_iso(),
        },
        {
            "passenger_id": "PAX-110",
            "name": "Siddharth Rao",
            "email": "siddharth.rao@sim.vayra",
            "phone": "+91-98450-33010",
            "origin": "BLR",
            "destination": "HYD",
            "travel_date": "2026-12-20",
            "time_preference": "Evening",
            "flexible_dates": False,
            "budget": 3800,
            "travellers_count": 3,
            "final_destination": "HITEC City Madhapur",
            "cab_required": True,
            "luggage_count": 3,
            "group_id": "GRP-BLR-HYD-04",
            "flight_id": "FLT-DA-512",
            "stage": "Confirmed",
            "cancelled_by": None,
            "created_at": now_iso(),
        },
        {
            "passenger_id": "PAX-111",
            "name": "Meenakshi Joshi",
            "email": "meenakshi.joshi@sim.vayra",
            "phone": "+91-98450-33011",
            "origin": "BLR",
            "destination": "HYD",
            "travel_date": "2026-12-20",
            "time_preference": "Evening",
            "flexible_dates": True,
            "budget": 3600,
            "travellers_count": 3,
            "final_destination": "Gachibowli Financial District",
            "cab_required": True,
            "luggage_count": 2,
            "group_id": "GRP-BLR-HYD-04",
            "flight_id": "FLT-DA-512",
            "stage": "Confirmed",
            "cancelled_by": None,
            "created_at": now_iso(),
        },
        {
            "passenger_id": "PAX-112",
            "name": "Arjun Malhotra",
            "email": "arjun.malhotra@sim.vayra",
            "phone": "+91-98110-11012",
            "origin": "DEL",
            "destination": "BLR",
            "travel_date": "2026-12-15",
            "time_preference": "Morning",
            "flexible_dates": True,
            "budget": 5500,
            "travellers_count": 1,
            "final_destination": "HSR Layout Sector 1",
            "cab_required": True,
            "luggage_count": 1,
            "group_id": None,
            "flight_id": "FLT-DA-204",
            "stage": "Waitlisted",
            "cancelled_by": None,
            "created_at": now_iso(),
        },
        {
            "passenger_id": "PAX-113",
            "name": "Tanya Bose",
            "email": "tanya.bose@sim.vayra",
            "phone": "+91-98200-22013",
            "origin": "BOM",
            "destination": "GOI",
            "travel_date": "2026-12-19",
            "time_preference": "Afternoon",
            "flexible_dates": True,
            "budget": 4100,
            "travellers_count": 2,
            "final_destination": "Candolim Main Road",
            "cab_required": True,
            "luggage_count": 2,
            "group_id": None,
            "flight_id": "FLT-DA-318",
            "stage": "Interested",
            "cancelled_by": None,
            "created_at": now_iso(),
        },
    ]
    db["passengers"].insert_many(passengers)

    quotations = [
        {
            "quotation_id": "QT-DEL-BLR-01",
            "group_id": "GRP-DEL-BLR-01",
            "airline": "Demo Airways",
            "fare_per_seat": 5150,
            "validity_hours": 48,
            "deposit_deadline": "2026-12-08",
            "group_rules": "Simulated group quote: minimum 6 active passengers required; 25% deposit locks seat.",
            "status": "Active (Simulated)",
            "accepted_by": ["PAX-101", "PAX-104", "PAX-105", "PAX-106"],
            "declined_by": [],
            "created_at": now_iso(),
        },
        {
            "quotation_id": "QT-BLR-HYD-04",
            "group_id": "GRP-BLR-HYD-04",
            "airline": "Demo Airways",
            "fare_per_seat": 3350,
            "validity_hours": 72,
            "deposit_deadline": "2026-12-10",
            "group_rules": "Simulated group quote: includes 15 kg check-in and coordinated airport cab window.",
            "status": "Active (Simulated)",
            "accepted_by": ["PAX-110", "PAX-111"],
            "declined_by": [],
            "created_at": now_iso(),
        },
    ]
    db["quotations"].insert_many(quotations)

    recompute_group_counts(db)
    rebuild_cabs(db)

    notifications = [
        {
            "notification_id": "NTF-1001",
            "passenger_id": "PAX-101",
            "title": "Group Confirmed & Shared Cab Ready (Simulated)",
            "message": "Your group GRP-DEL-BLR-01 on Demo Airways DA-204 is Feasible and your shared airport ride has been paired.",
            "category": "success",
            "read": False,
            "created_at": now_iso(),
        },
        {
            "notification_id": "NTF-1002",
            "passenger_id": "PAX-102",
            "title": "Simulated Group Quotation Received",
            "message": "Demo Airways issued a simulated group quote of ₹5,150/seat for GRP-DEL-BLR-01. Review and accept or decline.",
            "category": "action",
            "read": False,
            "created_at": now_iso(),
        },
        {
            "notification_id": "NTF-103",
            "passenger_id": "PAX-103",
            "title": "Group Forming — 3 of 6 Seats Matched",
            "message": "Your BOM → GOI group GRP-BOM-GOI-02 currently has 3 of 6 minimum seats. We will notify you as more travellers join.",
            "category": "info",
            "read": False,
            "created_at": now_iso(),
        },
    ]
    db["notifications"].insert_many(notifications)

    db["audit_logs"].insert_one(
        {
            "log_id": "LOG-SEED01",
            "timestamp": now_iso(),
            "role": "system",
            "user": "VAYRA Seeder (Simulated)",
            "action": "SEED_DEMO_DATA",
            "details": "Initialized 3 demo passengers, 10 simulated co-travellers, 4 Demo Airways flights, 4 groups, and shared cab clusters.",
            "target_id": None,
        }
    )


def generate_forty_passenger_scenario(db: Any) -> dict[str, Any]:
    """Load 40 simulated passengers across routes, trigger 5 cancellations, run recovery, and recalculate cabs."""
    seed_demo_data(force=True)

    routes = [
        ("DEL", "BLR", "2026-12-15", "Morning", "GRP-DEL-BLR-01", "FLT-DA-204", ["Koramangala", "HSR Layout", "Indiranagar", "Whitefield"]),
        ("DEL", "BLR", "2026-12-16", "Morning", "GRP-DEL-BLR-03", "FLT-DA-208", ["Koramangala", "Indiranagar", "MG Road"]),
        ("BOM", "GOI", "2026-12-18", "Afternoon", "GRP-BOM-GOI-02", "FLT-DA-318", ["Calangute", "Panjim", "Candolim"]),
        ("BLR", "HYD", "2026-12-20", "Evening", "GRP-BLR-HYD-04", "FLT-DA-512", ["HITEC City", "Gachibowli", "Banjara Hills"]),
    ]

    first_names = ["Aryan", "Diya", "Ishaan", "Kavya", "Manav", "Nandini", "Omkar", "Pooja", "Raghav", "Sanya"]
    last_names = ["Gupta", "Bhat", "Chatterjee", "Reddy", "Jain", "Pillai", "Saxena", "Trivedi", "Kulkarni", "Bose"]

    existing_count = db["passengers"].count_documents({})
    needed = max(0, 40 - existing_count)
    batch: list[dict[str, Any]] = []
    for i in range(needed):
        origin, dest, tdate, tpref, gid, fid, areas = routes[i % len(routes)]
        fn = first_names[i % len(first_names)]
        ln = last_names[(i * 3) % len(last_names)]
        pid = f"PAX-SIM-{200 + i}"
        stage = ["Confirmed", "Confirmed", "Accepted", "Quotation Received", "Matched"][i % 5]
        batch.append(
            {
                "passenger_id": pid,
                "name": f"{fn} {ln}",
                "email": f"{fn.lower()}.{ln.lower()}.{i}@sim.vayra",
                "phone": f"+91-98900-{30000 + i}",
                "origin": origin,
                "destination": dest,
                "travel_date": tdate,
                "time_preference": tpref,
                "flexible_dates": True,
                "budget": 5600 if dest == "BLR" else 4200,
                "travellers_count": 1 if i % 4 != 0 else 2,
                "final_destination": areas[i % len(areas)],
                "cab_required": True,
                "luggage_count": 1,
                "group_id": gid,
                "flight_id": fid,
                "stage": stage,
                "cancelled_by": None,
                "created_at": now_iso(),
            }
        )
    if batch:
        db["passengers"].insert_many(batch)

    # Trigger 5 simulated cancellations (excluding the 3 interactive demo login users)
    sim_candidates = list(db["passengers"].find({"passenger_id": {"$regex": "^PAX-SIM-"}}, {"_id": 0}).limit(5))
    cancelled_ids = [c["passenger_id"] for c in sim_candidates]
    if cancelled_ids:
        db["passengers"].update_many(
            {"passenger_id": {"$in": cancelled_ids}},
            {"$set": {"stage": "Cancelled", "cancelled_by": "Demo Mode (5-Cancellation Scenario)"}},
        )

    recompute_group_counts(db)
    cabs = rebuild_cabs(db)

    return {
        "total_passengers": db["passengers"].count_documents({}),
        "active_passengers": db["passengers"].count_documents({"stage": {"$ne": "Cancelled"}}),
        "cancelled_triggered": len(cancelled_ids),
        "cancelled_ids": cancelled_ids,
        "groups_count": db["groups"].count_documents({}),
        "cabs_assigned": len(cabs),
    }
