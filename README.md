# Vayra – Together, We Fly

Interactive travel-tech prototype connecting passengers on similar routes and dates into coordinated airline group bookings and shared airport cabs, powered by a **Dynamic Recovery Engine**.

> **Simulated Prototype Notice:** All demo logins, fares, quotations, Demo Airways flight schedules, cab assignments, and business model numbers are strictly simulated.

## Stack
- **Frontend:** React 19 + Vite + Tailwind CSS v4 + React Router + Lucide Icons
- **Backend:** FastAPI + PyMongo (`MONGO_URI` when MongoDB is available, automatic `mongomock` fallback when local `mongod` is not running) + Google OR-Tools CP-SAT matcher

## Demo Login Credentials (Simulated)
- **Passenger 1 (Confirmed, DEL → BLR):** `aarav.mehta@demo.vayra` / `pass123`
- **Passenger 2 (Quote Pending, DEL → BLR):** `priya.nair@demo.vayra` / `pass123`
- **Passenger 3 (Group Forming, BOM → GOI):** `rohan.kapoor@demo.vayra` / `pass123`
- **Airline Operator (Demo Airways):** `ops@demoairways.vayra` / `airline123`

## Running Locally

### 1. Backend (FastAPI on port 8000)
```powershell
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000
```

### 2. Frontend (Vite on port 5173)
```powershell
cd frontend
npm.cmd run dev -- --port 5173
```

### 3. Backend Tests
```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```
