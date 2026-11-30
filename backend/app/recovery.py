"""Dynamic Recovery Engine for VAYRA (Airline-controlled proposals, never silent mutations)."""

from __future__ import annotations

import secrets
from datetime import datetime, timedelta
from typing import Any

from .auth import now_iso
from .matching import match_shared_cabs


def _step_entry(step_key: str, label: str, active: bool, summary: str) -> dict[str, Any]:
    return {
        "step": step_key,
        "label": label,
        "triggered": active,
        "summary": summary,
    }


def simulate_recovery(
    db: Any,
    scenario: str,
    group_id: str | None = None,
    passenger_ids: list[str] | None = None,
    flight_id: str | None = None,
    delay_minutes: int = 0,
    extend_window_days: int = 2,
) -> dict[str, Any]:
    """
    Evaluate one of 3 disruption scenarios and generate airline-reviewable Proposed Changes.
    Never silently modifies confirmed bookings.
    """
    passenger_ids = passenger_ids or []
    groups = list(db["groups"].find({}, {"_id": 0}))
    passengers = list(db["passengers"].find({}, {"_id": 0}))
    flights = list(db["flights"].find({}, {"_id": 0}))
    cabs = list(db["cabs"].find({}, {"_id": 0}))

    group_map = {g["group_id"]: g for g in groups}
    proposals_to_insert: list[dict[str, Any]] = []

    if scenario == "cancellation":
        target_group = group_map.get(group_id or "") or (groups[0] if groups else None)
        if not target_group:
            raise ValueError("No travel group found for cancellation recovery.")

        gid = target_group["group_id"]
        group_pax = [p for p in passengers if p.get("group_id") == gid and p.get("stage") != "Cancelled"]
        cancelled_set = set(passenger_ids) if passenger_ids else ({group_pax[0]["passenger_id"]} if group_pax else set())

        before_interested = sum(p.get("travellers_count", 1) for p in group_pax)
        before_confirmed = sum(p.get("travellers_count", 1) for p in group_pax if p.get("stage") == "Confirmed")
        remaining_pax = [p for p in group_pax if p["passenger_id"] not in cancelled_set]
        after_interested = sum(p.get("travellers_count", 1) for p in remaining_pax)
        after_confirmed = sum(p.get("travellers_count", 1) for p in remaining_pax if p.get("stage") == "Confirmed")
        min_size = target_group.get("min_group_size", 6)

        before_feasible = before_interested >= min_size
        after_feasible = after_interested >= min_size

        # Find merge candidate on same route
        merge_candidate = next(
            (
                g
                for g in groups
                if g["group_id"] != gid
                and g["origin"] == target_group["origin"]
                and g["destination"] == target_group["destination"]
                and g.get("status") not in ("Cancelled", "Released")
            ),
            None,
        )

        # Waitlist candidates on same route
        waitlist_pax = [
            p
            for p in passengers
            if p.get("stage") == "Waitlisted"
            and p["origin"] == target_group["origin"]
            and p["destination"] == target_group["destination"]
        ]

        waitlist_seats = sum(p.get("travellers_count", 1) for p in waitlist_pax)
        recovered_by_waitlist = not after_feasible and (after_interested + waitlist_seats >= min_size)

        next_date = (
            datetime.strptime(target_group["travel_date"], "%Y-%m-%d") + timedelta(days=1)
        ).strftime("%Y-%m-%d")

        steps = [
            _step_entry(
                "waitlist",
                "1. Waitlist Promotion",
                bool(waitlist_pax),
                (
                    f"Promote {len(waitlist_pax)} waitlisted request(s) ({waitlist_seats} seat(s)) on {target_group['origin']}→{target_group['destination']}."
                    if waitlist_pax
                    else "No waitlisted passengers available on this route."
                ),
            ),
            _step_entry(
                "shift_date",
                "2. Shift Date",
                not after_feasible and not recovered_by_waitlist and not merge_candidate,
                f"Propose shifting remaining {len(remaining_pax)} passenger(s) to {next_date} to consolidate demand."
                if (not after_feasible and not recovered_by_waitlist and not merge_candidate)
                else f"Date shift to {next_date} queued as secondary fallback.",
            ),
            _step_entry(
                "merge",
                "3. Merge Groups",
                not after_feasible and not recovered_by_waitlist and merge_candidate is not None,
                (
                    f"Merge remaining {len(remaining_pax)} passenger(s) into {merge_candidate['group_id']} ({merge_candidate['travel_date']})."
                    if merge_candidate
                    else "No active sibling group on same route for immediate merge."
                ),
            ),
            _step_entry(
                "split",
                "4. Split Cab / Sub-batch",
                len(cancelled_set) > 0,
                "Recalculate shared airport cab seats after removing cancelled riders.",
            ),
            _step_entry(
                "release",
                "5. Release Group (Last Resort)",
                not after_feasible and not recovered_by_waitlist and merge_candidate is None and len(remaining_pax) < 2,
                "Only triggered if group remains non-viable after waitlist, shift, and merge.",
            ),
        ]

        # Build Proposed Changes (airline must approve before passengers see them)
        if waitlist_pax and not after_feasible:
            for wp in waitlist_pax[:2]:
                proposals_to_insert.append(
                    {
                        "proposal_id": f"PRP-{secrets.token_hex(4).upper()}",
                        "scenario": "cancellation",
                        "recovery_step": "waitlist",
                        "group_id": gid,
                        "passenger_id": wp["passenger_id"],
                        "passenger_name": wp["name"],
                        "change_type": "Waitlist Promotion",
                        "title": f"Seat opened in {gid} ({target_group['origin']} → {target_group['destination']})",
                        "description": f"Promote waitlisted booking onto {gid} on {target_group['travel_date']} at simulated group fare.",
                        "proposed_value": {"target_group_id": gid, "travel_date": target_group["travel_date"]},
                        "airline_status": "Pending Airline Approval",
                        "passenger_status": "Awaiting Airline Approval",
                        "created_at": now_iso(),
                    }
                )
        elif not after_feasible and merge_candidate:
            for rp in remaining_pax:
                proposals_to_insert.append(
                    {
                        "proposal_id": f"PRP-{secrets.token_hex(4).upper()}",
                        "scenario": "cancellation",
                        "recovery_step": "merge",
                        "group_id": gid,
                        "passenger_id": rp["passenger_id"],
                        "passenger_name": rp["name"],
                        "change_type": "Group Merge",
                        "title": f"Merge {gid} into {merge_candidate['group_id']} ({merge_candidate['travel_date']})",
                        "description": (
                            f"Group {gid} dropped to {after_interested}/{min_size} seats after cancellation. "
                            f"Approve moving to compatible group {merge_candidate['group_id']} on {merge_candidate['travel_date']}."
                        ),
                        "proposed_value": {
                            "from_group_id": gid,
                            "to_group_id": merge_candidate["group_id"],
                            "new_date": merge_candidate["travel_date"],
                        },
                        "airline_status": "Pending Airline Approval",
                        "passenger_status": "Awaiting Airline Approval",
                        "created_at": now_iso(),
                    }
                )
        elif not after_feasible:
            for rp in remaining_pax:
                proposals_to_insert.append(
                    {
                        "proposal_id": f"PRP-{secrets.token_hex(4).upper()}",
                        "scenario": "cancellation",
                        "recovery_step": "shift_date",
                        "group_id": gid,
                        "passenger_id": rp["passenger_id"],
                        "passenger_name": rp["name"],
                        "change_type": "Date Shift",
                        "title": f"Shift {gid} departure to {next_date}",
                        "description": f"Consolidate group to {next_date} to preserve group fare eligibility after {len(cancelled_set)} cancellation(s).",
                        "proposed_value": {"group_id": gid, "new_date": next_date},
                        "airline_status": "Pending Airline Approval",
                        "passenger_status": "Awaiting Airline Approval",
                        "created_at": now_iso(),
                    }
                )
        else:
            # Group stayed feasible; propose updated cab reassignment for confirmed riders if needed
            for rp in remaining_pax[:2]:
                proposals_to_insert.append(
                    {
                        "proposal_id": f"PRP-{secrets.token_hex(4).upper()}",
                        "scenario": "cancellation",
                        "recovery_step": "split",
                        "group_id": gid,
                        "passenger_id": rp["passenger_id"],
                        "passenger_name": rp["name"],
                        "change_type": "Cab Reassignment",
                        "title": f"Updated shared airport ride for {gid}",
                        "description": f"Group remains feasible ({after_interested}/{min_size}). Updated shared cab vehicle sizing after cancellation.",
                        "proposed_value": {"group_id": gid, "note": "Recalculated cab vehicle & split fare"},
                        "airline_status": "Pending Airline Approval",
                        "passenger_status": "Awaiting Airline Approval",
                        "created_at": now_iso(),
                    }
                )

        projected_seats = after_interested + (waitlist_seats if recovered_by_waitlist else 0)
        projected_feasible = projected_seats >= min_size or (merge_candidate is not None and not after_feasible)

        summary = {
            "scenario": "cancellation",
            "group_id": gid,
            "route": f"{target_group['origin']} → {target_group['destination']}",
            "cancelled_passenger_ids": list(cancelled_set),
            "before": {
                "interested_seats": before_interested,
                "confirmed_seats": before_confirmed,
                "min_group_size": min_size,
                "feasibility": "Feasible" if before_feasible else "Below Threshold",
            },
            "after": {
                "interested_seats": after_interested,
                "confirmed_seats": after_confirmed,
                "min_group_size": min_size,
                "feasibility": "Feasible" if after_feasible else "Needs Recovery",
                "post_recovery_outlook": "Recovered / Viable" if projected_feasible else "At Risk — Release Option",
            },
            "steps": steps,
            "proposals": proposals_to_insert,
        }

    elif scenario == "flight_delay":
        target_flight = next((f for f in flights if f["flight_id"] == flight_id), flights[0] if flights else None)
        if not target_flight:
            raise ValueError("No flight found for delay recovery.")

        applied_delay = delay_minutes if delay_minutes > 0 else max(target_flight.get("delay_minutes", 0), 75)
        affected_pax = [
            p
            for p in passengers
            if p.get("flight_id") == target_flight["flight_id"] and p.get("stage") != "Cancelled"
        ]

        # Simulate before & after cabs
        before_cabs = match_shared_cabs(passengers, flights, cabs)
        simulated_flights = [
            {**f, "delay_minutes": applied_delay} if f["flight_id"] == target_flight["flight_id"] else f
            for f in flights
        ]
        after_cabs = match_shared_cabs(passengers, simulated_flights, cabs)

        # Calculate new arrival time
        hh, mm = map(int, target_flight["scheduled_arrival"].split(":"))
        total_min = (hh * 60 + mm + applied_delay) % (24 * 60)
        new_arrival = f"{total_min // 60:02d}:{total_min % 60:02d}"

        for ap in affected_pax:
            if ap.get("cab_required"):
                matched_cab = next(
                    (c for c in after_cabs if any(r["passenger_id"] == ap["passenger_id"] for r in c["riders"])),
                    None,
                )
                proposals_to_insert.append(
                    {
                        "proposal_id": f"PRP-{secrets.token_hex(4).upper()}",
                        "scenario": "flight_delay",
                        "recovery_step": "split",
                        "group_id": ap.get("group_id"),
                        "flight_id": target_flight["flight_id"],
                        "passenger_id": ap["passenger_id"],
                        "passenger_name": ap["name"],
                        "change_type": "New Shared Cab Window",
                        "title": f"Flight {target_flight['flight_number']} delayed +{applied_delay}m — New cab pickup",
                        "description": (
                            f"Arrival shifted from {target_flight['scheduled_arrival']} to {new_arrival}. "
                            + (
                                f"Reassigned to {matched_cab['cab_id']} ({matched_cab['vehicle_type']}, pickup {matched_cab['pickup_window']})."
                                if matched_cab
                                else "Reassigned to next arrival wave shared cab."
                            )
                        ),
                        "proposed_value": {
                            "flight_id": target_flight["flight_id"],
                            "delay_minutes": applied_delay,
                            "new_arrival": new_arrival,
                            "new_cab_id": matched_cab["cab_id"] if matched_cab else "CAB-REASSIGN",
                        },
                        "airline_status": "Pending Airline Approval",
                        "passenger_status": "Awaiting Airline Approval",
                        "created_at": now_iso(),
                    }
                )

        steps = [
            _step_entry("waitlist", "1. Waitlist Check", False, "No seat cancellations in flight delay scenario."),
            _step_entry("shift_date", "2. Shift Flight Arrival", True, f"Flight {target_flight['flight_number']} arrival shifted +{applied_delay} mins to {new_arrival}."),
            _step_entry("merge", "3. Merge Cab Waves", len(after_cabs) <= len(before_cabs), "Consolidate delayed arrivals into next compatible airport cab wave."),
            _step_entry("split", "4. Split Delayed Riders", True, f"Separated {len(affected_pax)} delayed passenger(s) from on-time cab pickups."),
            _step_entry("release", "5. Release Ride", False, "All delayed riders retained with updated cab assignment."),
        ]

        summary = {
            "scenario": "flight_delay",
            "flight_id": target_flight["flight_id"],
            "flight_number": target_flight["flight_number"],
            "route": f"{target_flight['origin']} → {target_flight['destination']}",
            "delay_minutes": applied_delay,
            "before": {
                "arrival_time": target_flight["scheduled_arrival"],
                "affected_passengers": len(affected_pax),
                "cab_clusters": len(before_cabs),
            },
            "after": {
                "arrival_time": new_arrival,
                "affected_passengers": len(affected_pax),
                "cab_clusters": len(after_cabs),
                "recalculated_cabs": [
                    {
                        "cab_id": c["cab_id"],
                        "zone": c["zone"],
                        "pickup_window": c["pickup_window"],
                        "vehicle_type": c["vehicle_type"],
                        "occupied_seats": c["occupied_seats"],
                        "cost_per_person": c["cost_per_person"],
                    }
                    for c in after_cabs
                ],
            },
            "steps": steps,
            "proposals": proposals_to_insert,
        }

    elif scenario == "insufficient_size":
        target_group = group_map.get(group_id or "") or next(
            (g for g in groups if g.get("interested_count", 0) < g.get("min_group_size", 6)),
            groups[0] if groups else None,
        )
        if not target_group:
            raise ValueError("No travel group found for insufficient group size recovery.")

        gid = target_group["group_id"]
        group_pax = [p for p in passengers if p.get("group_id") == gid and p.get("stage") != "Cancelled"]
        current_seats = sum(p.get("travellers_count", 1) for p in group_pax)
        min_size = target_group.get("min_group_size", 6)
        shortfall = max(0, min_size - current_seats)

        alt_date = (
            datetime.strptime(target_group["travel_date"], "%Y-%m-%d") + timedelta(days=extend_window_days)
        ).strftime("%Y-%m-%d")

        flexible_matches = [
            p
            for p in passengers
            if p.get("group_id") != gid
            and p.get("stage") in ("Interested", "Waitlisted")
            and p["origin"] == target_group["origin"]
            and p["destination"] == target_group["destination"]
            and p.get("flexible_dates")
        ]

        alt_group = next(
            (
                g
                for g in groups
                if g["group_id"] != gid
                and g["origin"] == target_group["origin"]
                and g["destination"] == target_group["destination"]
                and g.get("interested_count", 0) >= g.get("min_group_size", 6)
            ),
            None,
        )

        for gp in group_pax:
            proposals_to_insert.append(
                {
                    "proposal_id": f"PRP-{secrets.token_hex(4).upper()}",
                    "scenario": "insufficient_size",
                    "recovery_step": "merge" if alt_group else "shift_date",
                    "group_id": gid,
                    "passenger_id": gp["passenger_id"],
                    "passenger_name": gp["name"],
                    "change_type": "Alternative Date / Window Extension" if not alt_group else "Group Merge Option",
                    "title": (
                        f"Join feasible group {alt_group['group_id']} ({alt_group['travel_date']})"
                        if alt_group
                        else f"Extend matching window +{extend_window_days} days (target {alt_date})"
                    ),
                    "description": (
                        f"Group {gid} has {current_seats}/{min_size} seats (shortfall {shortfall}). "
                        + (
                            f"Merge with {alt_group['group_id']} on {alt_group['travel_date']} to lock group fare immediately."
                            if alt_group
                            else f"Extend date flexibility window by {extend_window_days} days to absorb {len(flexible_matches)} nearby traveller(s)."
                        )
                    ),
                    "proposed_value": {
                        "group_id": gid,
                        "extend_window_days": extend_window_days,
                        "alternative_date": alt_group["travel_date"] if alt_group else alt_date,
                        "target_group_id": alt_group["group_id"] if alt_group else gid,
                    },
                    "airline_status": "Pending Airline Approval",
                    "passenger_status": "Awaiting Airline Approval",
                    "created_at": now_iso(),
                }
            )

        steps = [
            _step_entry("waitlist", "1. Waitlist & Flex Pool Scan", len(flexible_matches) > 0, f"Found {len(flexible_matches)} flexible traveller(s) on {target_group['origin']}→{target_group['destination']}."),
            _step_entry("shift_date", "2. Extend Window / Shift Date", True, f"Propose ±{extend_window_days}-day matching window / alternative date {alt_date}."),
            _step_entry("merge", "3. Merge With Viable Group", alt_group is not None, f"Merge candidate: {alt_group['group_id']} ({alt_group['travel_date']})." if alt_group else "No larger group on route; rely on extended matching window."),
            _step_entry("split", "4. Split", False, "Not required for undersized group."),
            _step_entry("release", "5. Release (If Unfilled)", shortfall > 3 and not alt_group, "Release only if shortfall persists after window extension."),
        ]

        summary = {
            "scenario": "insufficient_size",
            "group_id": gid,
            "route": f"{target_group['origin']} → {target_group['destination']}",
            "before": {
                "interested_seats": current_seats,
                "min_group_size": min_size,
                "shortfall": shortfall,
                "feasibility": "Feasible" if shortfall == 0 else "Insufficient Size",
            },
            "after": {
                "projected_seats": current_seats + sum(p.get("travellers_count", 1) for p in flexible_matches),
                "alternative_date": alt_group["travel_date"] if alt_group else alt_date,
                "flexible_candidates": len(flexible_matches),
                "feasibility": "Feasible via Window / Merge" if (alt_group or current_seats + len(flexible_matches) >= min_size) else "Extended Window Active",
            },
            "steps": steps,
            "proposals": proposals_to_insert,
        }
    else:
        raise ValueError(f"Unknown recovery scenario: {scenario}")

    if proposals_to_insert:
        db["proposed_changes"].insert_many([{**p} for p in proposals_to_insert])

    return summary
