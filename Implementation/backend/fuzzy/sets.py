from typing import Dict
from .membership import triangular, shoulder_left, shoulder_right

def get_temperature_memberships(temp: float) -> Dict[str, float]:
    """
    Evaluates temperature against 3 linguistic sets:
    Cold (<= 18°C), Moderate (15°C - 28°C), Hot (>= 24°C)
    """
    return {
        "Cold": shoulder_left(temp, 14.0, 19.0),
        "Moderate": triangular(temp, 16.0, 22.5, 29.0),
        "Hot": shoulder_right(temp, 25.0, 31.0),
    }

def get_soil_moisture_memberships(sm: float) -> Dict[str, float]:
    """
    Evaluates soil moisture percentage against 3 linguistic sets:
    Dry (<= 35%), Moist (30% - 68%), Wet (>= 60%)
    """
    return {
        "Dry": shoulder_left(sm, 22.0, 36.0),
        "Moist": triangular(sm, 30.0, 50.0, 70.0),
        "Wet": shoulder_right(sm, 62.0, 78.0),
    }

def get_humidity_memberships(humidity: float) -> Dict[str, float]:
    """
    Evaluates air relative humidity percentage against 3 linguistic sets:
    Low (<= 45%), Medium (40% - 75%), High (>= 70%)
    """
    return {
        "Low": shoulder_left(humidity, 32.0, 46.0),
        "Medium": triangular(humidity, 40.0, 57.5, 75.0),
        "High": shoulder_right(humidity, 68.0, 82.0),
    }

def get_consequent_membership(consequent: str, factor: float) -> float:
    """
    Output membership functions for watering adjustment factor over domain [0.0, 1.5]
    Consequents: None, VeryLow, Low, Medium, High, VeryHigh
    """
    if consequent in ["None", "Skip"]:
        return shoulder_left(factor, 0.05, 0.18)
    elif consequent == "VeryLow":
        return triangular(factor, 0.10, 0.32, 0.52)
    elif consequent == "Low":
        return triangular(factor, 0.42, 0.65, 0.88)
    elif consequent == "Medium":
        return triangular(factor, 0.80, 1.00, 1.20)
    elif consequent == "High":
        return triangular(factor, 1.10, 1.28, 1.42)
    elif consequent == "VeryHigh":
        return shoulder_right(factor, 1.25, 1.48)
    return 0.0
