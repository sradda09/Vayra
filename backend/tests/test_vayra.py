"""Comprehensive backend API & RBAC verification tests for VAYRA."""

from __future__ import annotations

import os
import sys

os.environ["VAYRA_USE_MOCK_DB"] = "1"
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.seed import seed_demo_data


@pytest.fixture(autouse=True)
def fresh_seed():
    seed_demo_data(force=True, clear_sessions=True)


client = TestClient(app)


def login_as(email: str, password: str, role: str) -> str:
    res = client.post("/api/auth/login", json={"email": email, "password": password, "role": role})
    assert res.status_code == 200, res.text
    return res.json()["token"]


def test_a_passenger_cannot_open_airline_endpoints():
    pax_token = login_as("aarav.mehta@demo.vayra", "pass123", "passenger")
    headers = {"X-Session-Token": pax_token}
    for method, path, body in [
        ("get", "/api/airline/dashboard", None),
        ("get", "/api/airline/groups", None),
        ("get", "/api/airline/recovery", None),
        ("post", "/api/airline/recovery/run", {"scenario": "cancellation"}),
        ("post", "/api/airline/demo/forty-passenger-scenario", None),
        ("patch", "/api/airline/flights/FLT-DA-204", {"delay_minutes": 45}),
    ]:
        r = (
            getattr(client, method)(path, headers=headers, json=body)
            if body is not None
            else getattr(client, method)(path, headers=headers)
        )
        assert r.status_code == 403, f"Expected 403 for {path}, got {r.status_code}"


def test_b_passenger_sees_no_other_passenger_pii_including_cabs():
    pax_token = login_as("aarav.mehta@demo.vayra", "pass123", "passenger")
    headers = {"X-Session-Token": pax_token}

    # Find Groups: strictly anonymous aggregate
    fg = client.get("/api/passenger/groups", headers=headers)
    assert fg.status_code == 200
    fg_text = fg.text
    for forbidden_name in ["Priya Nair", "Sneha Iyer", "Kabir Verma", "Ananya Sharma", "98110-11002", "priya.nair@demo.vayra"]:
        assert forbidden_name not in fg_text

    # Shared Cabs: strictly Rider 1, Rider 2...
    cabs = client.get("/api/passenger/cabs", headers=headers)
    assert cabs.status_code == 200
    cabs_data = cabs.json()["cabs"]
    assert len(cabs_data) >= 1
    labels = [r["label"] for r in cabs_data[0]["riders"]]
    assert any(lbl.startswith("Rider 1") for lbl in labels)
    cabs_text = cabs.text
    for forbidden_name in ["Sneha Iyer", "Kabir Verma", "Priya Nair", "98110-11004", "sneha.iyer@sim.vayra"]:
        assert forbidden_name not in cabs_text


def test_c_passenger_cannot_view_or_cancel_another_booking():
    pax1_token = login_as("aarav.mehta@demo.vayra", "pass123", "passenger")
    headers = {"X-Session-Token": pax1_token}

    # Try accessing PAX-102 directly by ID
    r_get = client.get("/api/passenger/booking/PAX-102", headers=headers)
    assert r_get.status_code == 403

    # Try cancelling PAX-102
    r_cancel = client.post("/api/passenger/bookings/PAX-102/cancel", headers=headers)
    assert r_cancel.status_code == 403

    # Cancelling own booking PAX-101 works and records cancelled_by
    r_own = client.post("/api/passenger/bookings/PAX-101/cancel", headers=headers)
    assert r_own.status_code == 200
    assert r_own.json()["stage"] == "Cancelled"
    assert "Aarav Mehta" in r_own.json()["cancelled_by"]


def test_d_full_recovery_flow_airline_to_passenger():
    air_token = login_as("ops@demoairways.vayra", "airline123", "airline")
    air_headers = {"X-Session-Token": air_token}

    # Run Recovery Engine Scenario C (Insufficient Size on GRP-BOM-GOI-02 affecting PAX-103 Rohan Kapoor)
    run_res = client.post(
        "/api/airline/recovery/run",
        headers=air_headers,
        json={"scenario": "insufficient_size", "group_id": "GRP-BOM-GOI-02", "extend_window_days": 2},
    )
    assert run_res.status_code == 200
    result = run_res.json()["result"]
    assert len(result["proposals"]) >= 1
    assert any(s["step"] == "waitlist" for s in result["steps"])

    # Pick proposal targeting PAX-103 (Rohan Kapoor)
    rohan_prop = next(p for p in result["proposals"] if p["passenger_id"] == "PAX-103")
    prop_id = rohan_prop["proposal_id"]

    # Before airline approval, passenger cannot see it
    pax3_token = login_as("rohan.kapoor@demo.vayra", "pass123", "passenger")
    pax3_headers = {"X-Session-Token": pax3_token}
    before_props = client.get("/api/passenger/proposals", headers=pax3_headers).json()["proposals"]
    assert all(p["proposal_id"] != prop_id for p in before_props)

    # Airline approves proposal
    approve_res = client.post(
        f"/api/airline/recovery/proposals/{prop_id}/decide",
        headers=air_headers,
        json={"decision": "approved", "note": "Approved for Rohan"},
    )
    assert approve_res.status_code == 200
    assert approve_res.json()["proposal"]["airline_status"] == "approved"

    # Now Rohan sees the proposal and accepts it
    after_props = client.get("/api/passenger/proposals", headers=pax3_headers).json()["proposals"]
    assert any(p["proposal_id"] == prop_id for p in after_props)

    resp_res = client.post(
        f"/api/passenger/proposals/{prop_id}/respond",
        headers=pax3_headers,
        json={"decision": "accepted"},
    )
    assert resp_res.status_code == 200
    assert resp_res.json()["passenger_status"] == "accepted"

    # Airline sees passenger accepted status
    rec_state = client.get("/api/airline/recovery", headers=air_headers).json()
    updated_prop = next(p for p in rec_state["proposals"] if p["proposal_id"] == prop_id)
    assert updated_prop["passenger_status"] == "accepted"


def test_e_logout_and_relogin_for_each_role_and_forty_passenger_demo():
    # Passenger login -> logout -> re-login
    t1 = login_as("priya.nair@demo.vayra", "pass123", "passenger")
    assert client.post("/api/auth/logout", headers={"X-Session-Token": t1}).status_code == 200
    assert client.get("/api/passenger/trips", headers={"X-Session-Token": t1}).status_code == 401
    t2 = login_as("priya.nair@demo.vayra", "pass123", "passenger")
    assert client.get("/api/passenger/trips", headers={"X-Session-Token": t2}).status_code == 200

    # Airline login -> 40-pax demo scenario -> logout -> re-login
    a1 = login_as("ops@demoairways.vayra", "airline123", "airline")
    demo_res = client.post("/api/airline/demo/forty-passenger-scenario", headers={"X-Session-Token": a1})
    assert demo_res.status_code == 200
    assert demo_res.json()["summary"]["total_passengers"] >= 40
    assert demo_res.json()["summary"]["cancelled_triggered"] == 5

    assert client.post("/api/auth/logout", headers={"X-Session-Token": a1}).status_code == 200
    assert client.get("/api/airline/dashboard", headers={"X-Session-Token": a1}).status_code == 401
    a2 = login_as("ops@demoairways.vayra", "airline123", "airline")
    assert client.get("/api/airline/dashboard", headers={"X-Session-Token": a2}).status_code == 200


def test_f_recovery_scenarios_a_b_and_quotations_and_cabs():
    air_token = login_as("ops@demoairways.vayra", "airline123", "airline")
    air_headers = {"X-Session-Token": air_token}

    # Scenario A: Cancellation on GRP-DEL-BLR-01
    res_a = client.post(
        "/api/airline/recovery/run",
        headers=air_headers,
        json={"scenario": "cancellation", "group_id": "GRP-DEL-BLR-01", "passenger_ids": ["PAX-104", "PAX-106"]},
    )
    assert res_a.status_code == 200
    assert res_a.json()["result"]["before"]["interested_seats"] > res_a.json()["result"]["after"]["interested_seats"]

    # Scenario B: Flight Delay on FLT-DA-204
    res_b = client.post(
        "/api/airline/recovery/run",
        headers=air_headers,
        json={"scenario": "flight_delay", "flight_id": "FLT-DA-204", "delay_minutes": 90},
    )
    assert res_b.status_code == 200
    assert res_b.json()["result"]["after"]["arrival_time"] != res_b.json()["result"]["before"]["arrival_time"]

    # Passenger registers a new trip and sees confirmation
    pax_token = login_as("priya.nair@demo.vayra", "pass123", "passenger")
    pax_headers = {"X-Session-Token": pax_token}
    reg = client.post(
        "/api/passenger/register",
        headers=pax_headers,
        json={
            "name": "Priya Nair",
            "email": "priya.nair@demo.vayra",
            "phone": "+91-98110-11002",
            "origin": "BLR",
            "destination": "HYD",
            "travel_date": "2026-12-20",
            "time_preference": "Evening",
            "flexible_dates": True,
            "budget": 4000,
            "travellers_count": 1,
            "final_destination": "HITEC City",
            "cab_required": True,
            "luggage_count": 1,
        },
    )
    assert reg.status_code == 200
    assert reg.json()["matched_group_id"] == "GRP-BLR-HYD-04"

    # Airline confirms a shared cab demo
    cabs = client.get("/api/airline/cabs", headers=air_headers).json()["cabs"]
    assert len(cabs) >= 1
    conf = client.post("/api/airline/cabs/confirm", headers=air_headers, json={"cab_id": cabs[0]["cab_id"]})
    assert conf.status_code == 200
    assert conf.json()["cab"]["status"] == "Confirmed (Demo)"

