import os
import csv
from typing import Dict, Any, List, Optional

DATASET_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "plant_catalog.csv")

# Cache in memory
_catalog: Dict[str, Dict[str, Any]] = {}

def load_catalog() -> Dict[str, Dict[str, Any]]:
    global _catalog
    if _catalog:
        return _catalog

    catalog = {}
    if os.path.exists(DATASET_PATH):
        with open(DATASET_PATH, mode="r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                name = row.get("Plant Name", "").strip()
                if not name:
                    continue
                ml_val = 220
                try:
                    ml_val = int(row.get("Water (ml/L)") or row.get("Base Water Quantity (1L Pot)", "220").replace("ml", "").strip())
                except ValueError:
                    ml_val = 220

                freq_val = 2
                try:
                    freq_val = int(row.get("Watering Frequency (Days/Week)", "2").strip())
                except ValueError:
                    freq_val = 2

                key = name.lower()
                catalog[key] = {
                    "plantName": name,
                    "waterMlPerLitre": ml_val,
                    "daysPerWeek": freq_val,
                    "hasSensorDataset": name.lower() in ["jasmine", "tomato", "keladi jasmine"],
                }

    _catalog = catalog
    return _catalog

def get_catalog_list() -> List[Dict[str, Any]]:
    cat = load_catalog()
    return list(cat.values())

def get_plant_spec(plant_name: str) -> Dict[str, Any]:
    cat = load_catalog()
    clean = plant_name.strip().lower()

    # Exact match
    if clean in cat:
        return cat[clean]

    # Substring match
    for k, v in cat.items():
        if k in clean or clean in k:
            return v

    # Fallback default
    return {
        "plantName": plant_name,
        "waterMlPerLitre": 220,
        "daysPerWeek": 2,
        "hasSensorDataset": False,
    }

def calculate_base_water_ml(plant_name: str, pot_volume_litres: float) -> int:
    spec = get_plant_spec(plant_name)
    rate = spec.get("waterMlPerLitre", 220)
    raw = rate * max(0.2, pot_volume_litres)
    return max(10, int(round(raw)))
