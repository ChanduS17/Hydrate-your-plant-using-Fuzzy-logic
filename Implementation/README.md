# Hydrate Your Plant

A web application for managing indoor and garden plant watering schedules. It adjusts recommended watering volumes with a 27-rule Mamdani fuzzy inference system built in Python and sends email reminders to caretakers.

## Features

- **Mamdani Fuzzy Logic Engine**: Takes temperature, soil moisture, and relative humidity readings and outputs a crisp watering multiplier via centroid defuzzification (`backend/fuzzy/`).
- **Caretaker Reminders**: Sends email notifications with the recommended volume (ml), sensor snapshot, and explanation to friends or housemates looking after a plant (`backend/services/email_service.py`).
- **Today-Locked Watering Actions**: Watering sessions can be logged for today's scheduled pours, attributing each pour to the person who completed it.
- **Health Score & Care History**: Tracks recent completed, delayed, and missed pours per plant along with custom schedules and watering volume overrides.

## Fuzzy Logic Engine

The inference system evaluates three inputs across 27 hand-crafted rules:

- **Temperature (°C)**: Cold, Mild, Hot
- **Soil Moisture (%)**: Dry, Moist, Wet
- **Relative Humidity (%)**: Dry, Normal, Humid

Each rule outputs a multiplier fuzzy set (`Skip`, `VeryLow`, `Low`, `Normal`, `High`) over `z` in `[0.0, 1.6]`. The aggregated curve is defuzzified by Center of Area integration to compute `V_suggested = max(10, round_10(baseWaterMl * z*))` (or `0` when `z* < 0.20` or the soil is predominantly wet).

## Running Locally

### Backend

From the repository root:

```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

Run the Flask server from the root directory:

```bash
PYTHONPATH=backend backend/venv/bin/python backend/app.py
```

### Frontend

```bash
cd client
npm install
npm run dev
```

### Tests

```bash
PYTHONPATH=backend backend/venv/bin/pytest backend/tests
```

## Demo Account

On startup, the backend initializes sample plants and caretakers from the CSV datasets (e.g., Sophia Miller, Alex Carter, and Sam Patel) into a pure-Python runtime store (no external database required):

- **Email**: `sophia@example.com`
- **Password**: `password123`
