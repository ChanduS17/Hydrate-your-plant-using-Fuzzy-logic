from typing import Dict, List, Any

# 27 Mamdani Fuzzy Rules over (Temperature, Soil Moisture, Humidity)
FUZZY_RULES: List[Dict[str, Any]] = [
    # Group 1: dry soil
    {
        "id": "R1",
        "description": "IF Temp is Cold AND Soil is Dry AND Humidity is High THEN Water is Low",
        "temp": "Cold", "soil": "Dry", "humidity": "High", "consequent": "Low",
    },
    {
        "id": "R2",
        "description": "IF Temp is Cold AND Soil is Dry AND Humidity is Medium THEN Water is Medium",
        "temp": "Cold", "soil": "Dry", "humidity": "Medium", "consequent": "Medium",
    },
    {
        "id": "R3",
        "description": "IF Temp is Cold AND Soil is Dry AND Humidity is Low THEN Water is Medium",
        "temp": "Cold", "soil": "Dry", "humidity": "Low", "consequent": "Medium",
    },
    {
        "id": "R4",
        "description": "IF Temp is Moderate AND Soil is Dry AND Humidity is High THEN Water is Medium",
        "temp": "Moderate", "soil": "Dry", "humidity": "High", "consequent": "Medium",
    },
    {
        "id": "R5",
        "description": "IF Temp is Moderate AND Soil is Dry AND Humidity is Medium THEN Water is High",
        "temp": "Moderate", "soil": "Dry", "humidity": "Medium", "consequent": "High",
    },
    {
        "id": "R6",
        "description": "IF Temp is Moderate AND Soil is Dry AND Humidity is Low THEN Water is High",
        "temp": "Moderate", "soil": "Dry", "humidity": "Low", "consequent": "High",
    },
    {
        "id": "R7",
        "description": "IF Temp is Hot AND Soil is Dry AND Humidity is High THEN Water is High",
        "temp": "Hot", "soil": "Dry", "humidity": "High", "consequent": "High",
    },
    {
        "id": "R8",
        "description": "IF Temp is Hot AND Soil is Dry AND Humidity is Medium THEN Water is VeryHigh",
        "temp": "Hot", "soil": "Dry", "humidity": "Medium", "consequent": "VeryHigh",
    },
    {
        "id": "R9",
        "description": "IF Temp is Hot AND Soil is Dry AND Humidity is Low THEN Water is VeryHigh",
        "temp": "Hot", "soil": "Dry", "humidity": "Low", "consequent": "VeryHigh",
    },

    # Group 2: moist soil
    {
        "id": "R10",
        "description": "IF Temp is Cold AND Soil is Moist AND Humidity is High THEN Water is None",
        "temp": "Cold", "soil": "Moist", "humidity": "High", "consequent": "None",
    },
    {
        "id": "R11",
        "description": "IF Temp is Cold AND Soil is Moist AND Humidity is Medium THEN Water is None",
        "temp": "Cold", "soil": "Moist", "humidity": "Medium", "consequent": "None",
    },
    {
        "id": "R12",
        "description": "IF Temp is Cold AND Soil is Moist AND Humidity is Low THEN Water is VeryLow",
        "temp": "Cold", "soil": "Moist", "humidity": "Low", "consequent": "VeryLow",
    },
    {
        "id": "R13",
        "description": "IF Temp is Moderate AND Soil is Moist AND Humidity is High THEN Water is None",
        "temp": "Moderate", "soil": "Moist", "humidity": "High", "consequent": "None",
    },
    {
        "id": "R14",
        "description": "IF Temp is Moderate AND Soil is Moist AND Humidity is Medium THEN Water is VeryLow",
        "temp": "Moderate", "soil": "Moist", "humidity": "Medium", "consequent": "VeryLow",
    },
    {
        "id": "R15",
        "description": "IF Temp is Moderate AND Soil is Moist AND Humidity is Low THEN Water is Low",
        "temp": "Moderate", "soil": "Moist", "humidity": "Low", "consequent": "Low",
    },
    {
        "id": "R16",
        "description": "IF Temp is Hot AND Soil is Moist AND Humidity is High THEN Water is Low",
        "temp": "Hot", "soil": "Moist", "humidity": "High", "consequent": "Low",
    },
    {
        "id": "R17",
        "description": "IF Temp is Hot AND Soil is Moist AND Humidity is Medium THEN Water is Medium",
        "temp": "Hot", "soil": "Moist", "humidity": "Medium", "consequent": "Medium",
    },
    {
        "id": "R18",
        "description": "IF Temp is Hot AND Soil is Moist AND Humidity is Low THEN Water is High",
        "temp": "Hot", "soil": "Moist", "humidity": "Low", "consequent": "High",
    },

    # Group 3: wet soil
    {
        "id": "R19",
        "description": "IF Temp is Cold AND Soil is Wet AND Humidity is High THEN Water is None",
        "temp": "Cold", "soil": "Wet", "humidity": "High", "consequent": "None",
    },
    {
        "id": "R20",
        "description": "IF Temp is Cold AND Soil is Wet AND Humidity is Medium THEN Water is None",
        "temp": "Cold", "soil": "Wet", "humidity": "Medium", "consequent": "None",
    },
    {
        "id": "R21",
        "description": "IF Temp is Cold AND Soil is Wet AND Humidity is Low THEN Water is None",
        "temp": "Cold", "soil": "Wet", "humidity": "Low", "consequent": "None",
    },
    {
        "id": "R22",
        "description": "IF Temp is Moderate AND Soil is Wet AND Humidity is High THEN Water is None",
        "temp": "Moderate", "soil": "Wet", "humidity": "High", "consequent": "None",
    },
    {
        "id": "R23",
        "description": "IF Temp is Moderate AND Soil is Wet AND Humidity is Medium THEN Water is None",
        "temp": "Moderate", "soil": "Wet", "humidity": "Medium", "consequent": "None",
    },
    {
        "id": "R24",
        "description": "IF Temp is Moderate AND Soil is Wet AND Humidity is Low THEN Water is None",
        "temp": "Moderate", "soil": "Wet", "humidity": "Low", "consequent": "None",
    },
    {
        "id": "R25",
        "description": "IF Temp is Hot AND Soil is Wet AND Humidity is High THEN Water is None",
        "temp": "Hot", "soil": "Wet", "humidity": "High", "consequent": "None",
    },
    {
        "id": "R26",
        "description": "IF Temp is Hot AND Soil is Wet AND Humidity is Medium THEN Water is None",
        "temp": "Hot", "soil": "Wet", "humidity": "Medium", "consequent": "None",
    },
    {
        "id": "R27",
        "description": "IF Temp is Hot AND Soil is Wet AND Humidity is Low THEN Water is VeryLow",
        "temp": "Hot", "soil": "Wet", "humidity": "Low", "consequent": "VeryLow",
    },
]
