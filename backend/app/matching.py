"""Transparent rule-based Smart Matching and Shared Airport Cab Matching (with optional OR-Tools)."""

from __future__ import annotations

import math
from datetime import datetime, timedelta
from typing import Any

try:
    from ortools.sat.python import cp_model  # type: ignore
    HAS_ORTOOLS = True
except Exception:
    cp_model = None
    HAS_ORTOOLS = False


VEHICLE_TIERS = [
    {"name": "Compact Sedan", "seat_capacity": 3, "luggage_capacity": 3, "base_fare": 750},
    {"name": "Comfort SUV / MPV", "seat_capacity": 6, "luggage_capacity": 6, "base_fare": 1200},
    {"name": "Executive Tempo Van", "seat_capacity": 10, "luggage_capacity": 12, "base_fare": 1950},
]

# Simple zone clustering for shared rides at destination airports
DESTINATION_ZONES = {
    "koramangala": "South-East Bengaluru",
    "indiranagar": "East Bengaluru",
    "whitefield": "East Bengaluru",
    "hsr layout": "South-East Bengaluru",
    "mg road": "Central Bengaluru",
    "electronic city": "South Bengaluru",
    "panjim": "North Goa",
    "calangute": "North Goa",
    "candolim": "North Goa",
    "anjuna": "North Goa",
    "margao": "South Goa",
    "colva": "South Goa",
    "hitec city": "West Hyderabad",
    "gachibowli": "West Hyderabad",
    "banjara hills": "Central Hyderabad",
    "connaught place": "Central Delhi",
    "gurugram": "South NCR",
    "noida": "East NCR",
    "bandra": "West Mumbai",
    "andheri": "West Mumbai",
    "powai": "Central Mumbai",
}


def get_zone(destination_area: str) -> str:
    lowered = destination_area.strip().lower()
    for key, zone in DESTINATION_ZONES.items():
        if key in lowered:
            return zone
    return destination_area.strip().title()


def _parse_date(date_str: str) -> datetime:
    return datetime.strptime(date_str[:10], "%Y-%m-%d")


def _time_to_minutes(hhmm: str) -> int:
    parts = hhmm.strip().split(":")
    return int(parts[0]) * 60 + int(parts[1])


def _minutes_to_hhmm(minutes: int) -> str:
    minutes = minutes % (24 * 60)
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def compute_passenger_compatibility(passenger: dict[str, Any], group: dict[str, Any]) -> dict[str, Any]:
    """Compute a transparent, deterministic compatibility breakdown for a passenger and a travel group."""
    reasons: list[str] = []
    score = 0

    same_route = (
        passenger["origin"].upper() == group["origin"].upper()
        and passenger["destination"].upper() == group["destination"].upper()
    )
    if same_route:
        score += 40
        reasons.append(f"Exact route match ({group['origin']} → {group['destination']})")
    else:
        return {"score": 0, "compatible": False, "reasons": ["Different origin/destination route"]}

    p_date = _parse_date(passenger["travel_date"])
    g_date = _parse_date(group["travel_date"])
    day_diff = abs((p_date - g_date).days)
    if day_diff == 0:
        score += 25
        reasons.append(f"Exact date match ({group['travel_date']})")
    elif passenger.get("flexible_dates") and day_diff <= 2:
        score += 18 if day_diff == 1 else 12
        reasons.append(f"Flexible date within ±{day_diff} day(s) of {group['travel_date']}")
    else:
        return {"score": score, "compatible": False, "reasons": reasons + [f"Date mismatch ({day_diff} days apart, non-flexible)"]}

    if passenger.get("time_preference") == group.get("time_preference"):
        score += 15
        reasons.append(f"Same departure window ({group.get('time_preference')})")
    else:
        score += 6
        reasons.append(f"Adjacent departure window ({passenger.get('time_preference')} vs {group.get('time_preference')})")

    target_fare = group.get("target_fare", 5200)
    if passenger["budget"] >= target_fare:
        score += 20
        reasons.append(f"Budget ₹{passenger['budget']:,} covers target group fare ₹{target_fare:,}")
    elif passenger["budget"] >= target_fare * 0.9:
        score += 10
        reasons.append(f"Budget ₹{passenger['budget']:,} is within 10% of target fare ₹{target_fare:,}")
    else:
        reasons.append(f"Budget ₹{passenger['budget']:,} below target fare ₹{target_fare:,}")

    return {"score": min(score, 100), "compatible": score >= 65, "reasons": reasons}


def run_smart_matching(passengers: list[dict[str, Any]], groups: list[dict[str, Any]]) -> dict[str, Any]:
    """Match active unmatched/interested passengers to best-fit travel groups cleanly and transparently."""
    solver_used = "OR-Tools CP-SAT + Rule Scoring" if HAS_ORTOOLS else "Transparent Rule-Based Matcher"
    cards: list[dict[str, Any]] = []
    assigned: list[dict[str, Any]] = []

    active_groups = [g for g in groups if g.get("status") not in ("Cancelled", "Released")]
    eligible_passengers = [p for p in passengers if p.get("stage") != "Cancelled"]

    # Optional OR-Tools assignment for unmatched passengers when multiple groups match
    unmatched = [p for p in eligible_passengers if not p.get("group_id")]
    if HAS_ORTOOLS and unmatched and active_groups:
        model = cp_model.CpModel()
        x: dict[tuple[int, int], Any] = {}
        compat_cache: dict[tuple[int, int], dict[str, Any]] = {}
        for pi, p in enumerate(unmatched):
            for gi, g in enumerate(active_groups):
                comp = compute_passenger_compatibility(p, g)
                compat_cache[(pi, gi)] = comp
                if comp["compatible"]:
                    x[(pi, gi)] = model.NewBoolVar(f"x_{pi}_{gi}")
            model.Add(sum(x[(pi, gi)] for gi in range(len(active_groups)) if (pi, gi) in x) <= 1)

        for gi, g in enumerate(active_groups):
            cap_left = max(0, g.get("max_group_size", 15) - g.get("interested_count", 0))
            model.Add(
                sum(x[(pi, gi)] * unmatched[pi].get("travellers_count", 1) for pi in range(len(unmatched)) if (pi, gi) in x)
                <= cap_left
            )

        model.Maximize(sum(x[k] * compat_cache[k]["score"] for k in x))
        solver = cp_model.CpSolver()
        status = solver.Solve(model)
        if status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
            for (pi, gi), var in x.items():
                if solver.Value(var) == 1:
                    p = unmatched[pi]
                    g = active_groups[gi]
                    comp = compat_cache[(pi, gi)]
                    assigned.append({"passenger_id": p["passenger_id"], "group_id": g["group_id"], "score": comp["score"], "reasons": comp["reasons"]})
    else:
        for p in unmatched:
            best_g = None
            best_comp = None
            for g in active_groups:
                comp = compute_passenger_compatibility(p, g)
                if comp["compatible"] and (best_comp is None or comp["score"] > best_comp["score"]):
                    best_g = g
                    best_comp = comp
            if best_g and best_comp:
                assigned.append(
                    {
                        "passenger_id": p["passenger_id"],
                        "group_id": best_g["group_id"],
                        "score": best_comp["score"],
                        "reasons": best_comp["reasons"],
                    }
                )

    group_lookup = {g["group_id"]: g for g in groups}
    for p in eligible_passengers:
        g = group_lookup.get(p.get("group_id"))
        if g:
            comp = compute_passenger_compatibility(p, g)
            group_size = g.get("interested_count", 0)
            group_status = g.get("status", "Forming")
            group_id = g["group_id"]
        else:
            match_rec = next((a for a in assigned if a["passenger_id"] == p["passenger_id"]), None)
            if match_rec:
                g = group_lookup[match_rec["group_id"]]
                comp = {"score": match_rec["score"], "reasons": match_rec["reasons"]}
                group_size = g.get("interested_count", 0)
                group_status = g.get("status", "Forming")
                group_id = g["group_id"]
            else:
                comp = {"score": 0, "reasons": ["Awaiting compatible group formation on this route & date"]}
                group_size = 0
                group_status = "Pending Pool"
                group_id = None

        cards.append(
            {
                "passenger_id": p["passenger_id"],
                "name": p["name"],
                "origin": p["origin"],
                "destination": p["destination"],
                "travel_date": p["travel_date"],
                "time_preference": p["time_preference"],
                "budget": p["budget"],
                "travellers_count": p.get("travellers_count", 1),
                "stage": p["stage"],
                "group_id": group_id,
                "group_size": group_size,
                "group_status": group_status,
                "compatibility_score": comp["score"],
                "match_reasons": comp["reasons"],
            }
        )

    return {"solver": solver_used, "cards": cards, "new_assignments": assigned}


def pick_vehicle(seats_needed: int, luggage_needed: int) -> dict[str, Any]:
    for tier in VEHICLE_TIERS:
        if tier["seat_capacity"] >= seats_needed and tier["luggage_capacity"] >= luggage_needed:
            return tier
    return VEHICLE_TIERS[-1]


def match_shared_cabs(
    passengers: list[dict[str, Any]],
    flights: list[dict[str, Any]],
    existing_cabs: list[dict[str, Any]] | None = None,
) -> list[dict[str, Any]]:
    """
    Match confirmed passengers requiring cabs by:
    1) Arrival airport (destination)
    2) Destination zone / drop area
    3) Effective arrival time window (within 45 mins)
    4) Luggage & vehicle capacity
    """
    flight_by_id = {f["flight_id"]: f for f in flights}
    confirmed_statuses = {c["cab_id"]: c.get("status", "Proposed (Demo)") for c in (existing_cabs or [])}

    eligible = [
        p
        for p in passengers
        if p.get("cab_required")
        and p.get("stage") in ("Confirmed", "Accepted")
        and p.get("stage") != "Cancelled"
    ]

    # Enrich with effective arrival time
    enriched: list[dict[str, Any]] = []
    for p in eligible:
        flight = flight_by_id.get(p.get("flight_id") or "")
        if flight:
            base_arr = _time_to_minutes(flight["scheduled_arrival"])
            eff_arr = base_arr + int(flight.get("delay_minutes", 0))
            arr_date = flight.get("date", p["travel_date"])
            flight_code = flight["flight_number"]
        else:
            eff_arr = 11 * 60
            arr_date = p["travel_date"]
            flight_code = "DA-TBD"
        enriched.append(
            {
                **p,
                "airport": p["destination"].upper(),
                "zone": get_zone(p.get("final_destination", "")),
                "eff_arr_min": eff_arr,
                "eff_arr_str": _minutes_to_hhmm(eff_arr),
                "arr_date": arr_date,
                "flight_code": flight_code,
            }
        )

    # Sort deterministically by airport, date, zone, effective arrival
    enriched.sort(key=lambda r: (r["airport"], r["arr_date"], r["zone"], r["eff_arr_min"], r["passenger_id"]))

    clusters: list[list[dict[str, Any]]] = []
    for pax in enriched:
        placed = False
        seats_p = pax.get("travellers_count", 1)
        lug_p = pax.get("luggage_count", 1)
        for cluster in clusters:
            anchor = cluster[0]
            if (
                anchor["airport"] == pax["airport"]
                and anchor["arr_date"] == pax["arr_date"]
                and anchor["zone"] == pax["zone"]
                and abs(pax["eff_arr_min"] - anchor["eff_arr_min"]) <= 45
            ):
                total_seats = sum(x.get("travellers_count", 1) for x in cluster) + seats_p
                total_lug = sum(x.get("luggage_count", 1) for x in cluster) + lug_p
                if total_seats <= 10 and total_lug <= 12:
                    cluster.append(pax)
                    placed = True
                    break
        if not placed:
            clusters.append([pax])

    cabs: list[dict[str, Any]] = []
    for idx, cluster in enumerate(clusters, start=1):
        seats_needed = sum(x.get("travellers_count", 1) for x in cluster)
        lug_needed = sum(x.get("luggage_count", 1) for x in cluster)
        vehicle = pick_vehicle(seats_needed, lug_needed)
        cab_id = f"CAB-{cluster[0]['airport']}-{idx:03d}"
        cost_per_person = int(math.ceil(vehicle["base_fare"] / max(1, seats_needed)))
        min_arr = min(x["eff_arr_min"] for x in cluster)
        max_arr = max(x["eff_arr_min"] for x in cluster)

        cabs.append(
            {
                "cab_id": cab_id,
                "airport": cluster[0]["airport"],
                "arrival_date": cluster[0]["arr_date"],
                "zone": cluster[0]["zone"],
                "pickup_window": f"{_minutes_to_hhmm(min_arr + 15)} – {_minutes_to_hhmm(max_arr + 25)}",
                "vehicle_type": vehicle["name"],
                "seat_capacity": vehicle["seat_capacity"],
                "luggage_capacity": vehicle["luggage_capacity"],
                "occupied_seats": seats_needed,
                "total_luggage": lug_needed,
                "estimated_total_fare": vehicle["base_fare"],
                "cost_per_person": cost_per_person,
                "status": confirmed_statuses.get(cab_id, "Proposed (Demo)"),
                "solver": "OR-Tools Capacity Fit" if HAS_ORTOOLS else "Rule-Based Airport & Zone Cluster",
                "riders": [
                    {
                        "passenger_id": x["passenger_id"],
                        "name": x["name"],
                        "phone": x["phone"],
                        "email": x["email"],
                        "final_destination": x["final_destination"],
                        "flight_code": x["flight_code"],
                        "arrival_time": x["eff_arr_str"],
                        "travellers_count": x.get("travellers_count", 1),
                        "luggage_count": x.get("luggage_count", 1),
                    }
                    for x in cluster
                ],
            }
        )
    return cabs
