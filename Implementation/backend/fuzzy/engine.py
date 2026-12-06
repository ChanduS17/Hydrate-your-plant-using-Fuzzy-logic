from typing import Dict, Any, List
from .sets import get_temperature_memberships, get_soil_moisture_memberships, get_humidity_memberships
from .rules import FUZZY_RULES
from .defuzzifier import centroid_defuzzify

def evaluate_fuzzy_watering(
    temp: float,
    soil_moisture: float,
    humidity: float,
    base_water_ml: int = 250
) -> Dict[str, Any]:
    """
    Evaluates the 27 Mamdani fuzzy rules over (Temperature, Soil Moisture, Humidity)
    and computes the crisp watering adjustment factor and volume via Centroid defuzzification.
    """
    # Fuzzify crisp inputs
    temp_sets = get_temperature_memberships(temp)
    soil_sets = get_soil_moisture_memberships(soil_moisture)
    hum_sets = get_humidity_memberships(humidity)

    # Evaluate Mamdani rules (min for AND, max for aggregation)
    strengths = {
        "None": 0.0,
        "VeryLow": 0.0,
        "Low": 0.0,
        "Medium": 0.0,
        "High": 0.0,
        "VeryHigh": 0.0,
    }
    rules_fired: List[Dict[str, Any]] = []

    for rule in FUZZY_RULES:
        # Firing strength = MIN(mu_temp, mu_soil, mu_humidity)
        alpha = min(
            temp_sets.get(rule["temp"], 0.0),
            soil_sets.get(rule["soil"], 0.0),
            hum_sets.get(rule["humidity"], 0.0),
        )
        if alpha > 0.01:
            rules_fired.append({
                "ruleId": rule["id"],
                "description": rule["description"],
                "strength": round(alpha, 3),
                "consequent": rule["consequent"],
            })
            consequent = rule["consequent"]
            if alpha > strengths[consequent]:
                strengths[consequent] = alpha

    # Defuzzify using centroid integration
    crisp_factor, area = centroid_defuzzify(strengths)

    # If soil is completely wet, enforce zero or minimal pour
    if soil_sets.get("Wet", 0.0) >= 0.85 and temp <= 26.0:
        crisp_factor = 0.0

    crisp_factor = round(max(0.0, min(1.50, crisp_factor)), 2)

    # Convert factor to volume rounded to nearest 10 ml
    if crisp_factor <= 0.12:
        suggested_ml = 0
        should_skip = True
    else:
        suggested_ml = max(10, int(round((base_water_ml * crisp_factor) / 10.0) * 10))
        should_skip = False

    percent_diff = int(round((crisp_factor - 1.0) * 100))

    # Build readable summary for the UI and email reminders
    dominant_soil = max(soil_sets.items(), key=lambda x: x[1])[0]
    dominant_temp = max(temp_sets.items(), key=lambda x: x[1])[0]
    dominant_hum = max(hum_sets.items(), key=lambda x: x[1])[0]

    if should_skip or crisp_factor == 0.0:
        verbal_suggestion = "Skip watering (Soil is adequately saturated or cold)"
        emoji = ""
        reason = f"Soil moisture is high ({soil_moisture:.1f}% Wet) with {dominant_temp.lower()} weather ({temp:.1f}°C). No additional water needed."
    elif crisp_factor >= 1.25:
        verbal_suggestion = "Heavy watering recommended"
        emoji = ""
        reason = f"Soil is Dry ({soil_moisture:.1f}%) and atmospheric demand is high ({temp:.1f}°C, {humidity:.1f}% RH). Increased by {percent_diff}%."
    elif crisp_factor >= 1.05:
        verbal_suggestion = "Slightly increase watering"
        emoji = ""
        reason = f"Soil is Dry ({soil_moisture:.1f}%) under mild conditions ({temp:.1f}°C, {humidity:.1f}% RH). Recommended volume: {suggested_ml} ml."
    elif crisp_factor >= 0.80:
        verbal_suggestion = "Standard baseline hydration"
        emoji = ""
        reason = f"Balanced conditions: Soil {soil_moisture:.1f}%, Temp {temp:.1f}°C, Humidity {humidity:.1f}%. Standard baseline pour applied."
    elif crisp_factor >= 0.40:
        verbal_suggestion = "Moderate / light pour"
        emoji = ""
        reason = f"Soil retains moisture ({soil_moisture:.1f}%), so hydration is reduced by {abs(percent_diff)}% to protect root system."
    else:
        verbal_suggestion = "Minimal sip only"
        emoji = ""
        reason = f"Cool temperature ({temp:.1f}°C) or moist soil ({soil_moisture:.1f}%). Minimal volume of {suggested_ml} ml recommended."

    crisp_bracket_text = f"[Crisp factor: {crisp_factor:.2f}, Target: {suggested_ml} ml (Base: {base_water_ml} ml)]"

    return {
        "finalFuzzyFactor": crisp_factor,
        "suggestedWaterMl": suggested_ml,
        "baseWaterMl": base_water_ml,
        "shouldSkipOrMinimal": should_skip,
        "verbalSuggestion": verbal_suggestion,
        "reason": reason,
        "crispBracketText": crisp_bracket_text,
        "crispDeltaMl": suggested_ml - base_water_ml,
        "sensorSnapshot": {
            "temp": round(temp, 1),
            "humidity": round(humidity, 1),
            "soilMoisture": round(soil_moisture, 1),
            "dominantSoil": dominant_soil,
            "dominantTemp": dominant_temp,
            "dominantHumidity": dominant_hum,
        },
        "badge": {
            "emoji": emoji,
            "temp": f"{temp:.1f}°C",
            "humidity": f"{humidity:.1f}%",
            "soilMoisture": f"{soil_moisture:.1f}%",
        },
        "rulesFired": rules_fired,
        "linguisticMemberships": {
            "temperature": {k: round(v, 3) for k, v in temp_sets.items()},
            "soilMoisture": {k: round(v, 3) for k, v in soil_sets.items()},
            "humidity": {k: round(v, 3) for k, v in hum_sets.items()},
            "outputStrengths": {k: round(v, 3) for k, v in strengths.items()},
        },
    }
