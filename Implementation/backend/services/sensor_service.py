import os
import csv
import random
from typing import Dict, Any, List

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "data")
JASMINE_CSV = os.path.join(DATA_DIR, "keladi_jasmine_200_fluctuating_records.csv")
TOMATO_CSV = os.path.join(DATA_DIR, "tomato_irrigation_100_fluctuating_records.csv")

_cached_records: Dict[str, List[Dict[str, float]]] = {}

def load_sensor_datasets():
    global _cached_records
    if _cached_records:
        return _cached_records

    # Jasmine sensor dataset
    jasmine_rows: List[Dict[str, float]] = []
    if os.path.exists(JASMINE_CSV):
        with open(JASMINE_CSV, mode="r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                try:
                    sm = float(row.get("Soil Moisture 1", 50.0))
                    hum = float(row.get("Humidity", 50.0))
                    temp = float(row.get("Env Temp", 24.0))
                    jasmine_rows.append({
                        "soil_moisture": round(sm, 1),
                        "humidity": round(hum, 1),
                        "temp": round(temp, 1),
                    })
                except ValueError:
                    continue

    # Tomato sensor dataset
    tomato_rows: List[Dict[str, float]] = []
    if os.path.exists(TOMATO_CSV):
        with open(TOMATO_CSV, mode="r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                try:
                    raw_sm = float(row.get("Soil moisture", 350.0))
                    hum = float(row.get("Humidity [%]", 65.0))
                    temp = float(row.get("Temperature [°C]", 25.0))
                    # Scale raw analog soil moisture (0 - 700) to percentage [0% - 100%]
                    scaled_sm = max(0.0, min(100.0, (raw_sm / 700.0) * 100.0))
                    tomato_rows.append({
                        "soil_moisture": round(scaled_sm, 1),
                        "raw_soil_moisture": round(raw_sm, 1),
                        "humidity": round(hum, 1),
                        "temp": round(temp, 1),
                    })
                except ValueError:
                    continue

    _cached_records = {
        "jasmine": jasmine_rows,
        "keladi jasmine": jasmine_rows,
        "tomato": tomato_rows,
    }
    return _cached_records

def get_supported_sensor_plants() -> List[str]:
    return ["Jasmine", "Tomato"]

def has_sensor_dataset(plant_name: str) -> bool:
    clean = plant_name.strip().lower()
    return "jasmine" in clean or "tomato" in clean or "keladi" in clean

def get_random_sensor_reading(plant_name: str) -> Dict[str, Any]:
    """
    Randomly samples one real sensor record (Temperature, Soil Moisture, Humidity)
    from the plant's dedicated dataset.
    """
    datasets = load_sensor_datasets()
    clean = plant_name.strip().lower()

    target_key = "jasmine"
    display_name = "Jasmine"
    if "tomato" in clean:
        target_key = "tomato"
        display_name = "Tomato"

    records = datasets.get(target_key, [])
    if not records:
        # Fallback realistic reading if file is missing
        return {
            "temp": 24.5,
            "soil_moisture": 35.0,
            "humidity": 55.0,
            "sourceDataset": "Simulated reading (dataset not found)",
            "recordIndex": 1,
            "totalRecords": 1,
            "plantTarget": display_name,
        }

    idx = random.randint(0, len(records) - 1)
    chosen = records[idx]

    return {
        "temp": chosen["temp"],
        "soil_moisture": chosen["soil_moisture"],
        "raw_soil_moisture": chosen.get("raw_soil_moisture"),
        "humidity": chosen["humidity"],
        "recordIndex": idx + 1,
        "totalRecords": len(records),
        "sourceDataset": f"{display_name} Dataset ({len(records)} real records)",
        "plantTarget": display_name,
    }
