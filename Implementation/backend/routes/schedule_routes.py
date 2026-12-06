from flask import Blueprint, request, jsonify, g
from datetime import datetime, date
from config import get_store, Config
from middleware.auth import require_auth
from services.sensor_service import get_random_sensor_reading
from fuzzy.engine import evaluate_fuzzy_watering
from services.email_service import send_watering_reminder_email

schedule_bp = Blueprint("schedules", __name__)

@schedule_bp.route("/plant/<plant_id>", methods=["GET"])
@require_auth
def get_plant_schedules(plant_id: str):
    store = get_store()
    schedules = list(store.schedules.find({"plantId": plant_id}).sort("date", 1))
    for s in schedules:
        s["_id"] = str(s["_id"])
    return jsonify({"schedules": schedules})

@schedule_bp.route("/trigger-eval", methods=["POST"])
@require_auth
def trigger_eval():
    """Samples fresh sensor readings from Dataset 2 and evaluates the 27 Mamdani rules for all plants."""
    store = get_store()
    plants = list(store.plants.find({"userId": g.user_id, "archived": {"$ne": True}}))
    count = 0

    for plant in plants:
        p_id = str(plant["_id"])
        sensor_snap = get_random_sensor_reading(plant.get("name", "Jasmine"))
        base_ml = plant.get("baseWaterMl", 250)

        fuzzy_res = evaluate_fuzzy_watering(
            temp=sensor_snap["temp"],
            soil_moisture=sensor_snap["soil_moisture"],
            humidity=sensor_snap["humidity"],
            base_water_ml=base_ml
        )

        store.schedules.update_many(
            {"plantId": p_id, "status": "pending"},
            {"$set": {
                "suggestedMl": fuzzy_res["suggestedWaterMl"],
                "fuzzyFactor": fuzzy_res["finalFuzzyFactor"],
                "sensorSnapshot": sensor_snap,
                "reason": fuzzy_res["reason"],
            }}
        )
        count += 1

    return jsonify({"message": f"Evaluated {count} plants using sensor datasets and 27 Mamdani rules", "evaluatedCount": count})

@schedule_bp.route("/trigger-reminders", methods=["POST"])
@require_auth
def trigger_reminders():
    """Dispatches watering reminder emails with exact total ml, fuzzy explanation, and crisp factor."""
    store = get_store()
    plants = list(store.plants.find({"userId": g.user_id, "archived": {"$ne": True}}))
    sent_count = 0

    for plant in plants:
        p_id = str(plant["_id"])
        caretakers = list(store.caretakers.find({"plantId": p_id}))
        recipients = [(ct.get("email"), ct.get("name", "Friend")) for ct in caretakers if ct.get("email")]
        if not recipients:
            recipients = [(g.user.get("email"), g.user.get("name", "Owner"))]

        sensor_snap = get_random_sensor_reading(plant.get("name", "Jasmine"))
        base_ml = plant.get("baseWaterMl", 250)
        fuzzy = evaluate_fuzzy_watering(
            temp=sensor_snap["temp"],
            soil_moisture=sensor_snap["soil_moisture"],
            humidity=sensor_snap["humidity"],
            base_water_ml=base_ml
        )

        for rec_email, rec_name in recipients:
            send_watering_reminder_email(
                recipient_email=rec_email,
                recipient_name=rec_name,
                plant_name=plant.get("name", "Plant"),
                plant_emoji=plant.get("emoji", "🌿"),
                suggested_ml=fuzzy["suggestedWaterMl"],
                base_ml=base_ml,
                crisp_factor=fuzzy["finalFuzzyFactor"],
                verbal_suggestion=fuzzy["verbalSuggestion"],
                reason=fuzzy["reason"],
                sensor_snapshot=fuzzy["sensorSnapshot"],
                app_url=Config.APP_URL
            )
            sent_count += 1

    return jsonify({"message": f"Dispatched {sent_count} reminder emails with fuzzy logic details", "sentCount": sent_count})
