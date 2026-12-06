from flask import Blueprint, request, jsonify, g
from datetime import datetime, timedelta, date, timezone
import secrets
from config import get_store, Config
from middleware.auth import require_auth
from services.plant_dataset_service import get_catalog_list, get_plant_spec, calculate_base_water_ml
from services.sensor_service import get_random_sensor_reading, get_supported_sensor_plants, has_sensor_dataset
from fuzzy.engine import evaluate_fuzzy_watering
from services.email_service import send_watering_reminder_email

plant_bp = Blueprint("plants", __name__)

def _build_schedule_docs_for_plant(plant_doc, plant_id: str, user_id: str, caretakers: list = None):
    """Build pending schedule documents matching each user-selected watering day and time."""
    base_ml = plant_doc.get("baseWaterMl", 250)
    day_schedules = plant_doc.get("daySchedules") or []
    pour_days = plant_doc.get("pourDaysOfWeek") or [1, 3, 5]
    day_times = plant_doc.get("dayTimes") or {}
    default_time = plant_doc.get("wateringTime") or "08:00"
    now_local = datetime.now()
    current_weekday = (now_local.weekday() + 1) % 7  # 0=Sun, 1=Mon, ..., 6=Sat

    assigned_to = None
    if caretakers:
        names = [c.get("name", "").strip() for c in caretakers if c.get("name")]
        if names:
            assigned_to = {
                "name": ", ".join(names),
                "email": caretakers[0].get("email", ""),
            }

    docs = []
    if day_schedules:
        for item in day_schedules:
            day_idx = item.get("dayIndex")
            date_str = item.get("date")
            time_str = item.get("time") or (day_times.get(str(day_idx)) if day_idx is not None else None) or default_time
            time_part = time_str[:5] if len(time_str) >= 5 else "08:00"

            if not date_str and day_idx is not None:
                offset = (int(day_idx) - current_weekday + 7) % 7
                target_dt = now_local + timedelta(days=offset)
                date_str = target_dt.strftime("%Y-%m-%d")
            elif not date_str:
                date_str = now_local.strftime("%Y-%m-%d")

            doc = {
                "plantId": plant_id,
                "userId": user_id,
                "date": f"{date_str}T{time_part}:00",
                "dayIndex": day_idx,
                "dayName": item.get("dayName"),
                "baseMl": base_ml,
                "suggestedMl": base_ml,
                "fuzzyFactor": 1.0,
                "status": "pending",
                "createdAt": datetime.utcnow().isoformat() + "Z",
            }
            if assigned_to:
                doc["assignedTo"] = assigned_to
            docs.append(doc)
    else:
        day_names_full = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
        for d in pour_days:
            try:
                day_idx = int(d)
            except Exception:
                continue
            offset = (day_idx - current_weekday + 7) % 7
            target_dt = now_local + timedelta(days=offset)
            date_str = target_dt.strftime("%Y-%m-%d")
            time_str = day_times.get(str(day_idx)) or default_time
            time_part = time_str[:5] if len(time_str) >= 5 else "08:00"
            doc = {
                "plantId": plant_id,
                "userId": user_id,
                "date": f"{date_str}T{time_part}:00",
                "dayIndex": day_idx,
                "dayName": day_names_full[day_idx] if 0 <= day_idx < 7 else None,
                "baseMl": base_ml,
                "suggestedMl": base_ml,
                "fuzzyFactor": 1.0,
                "status": "pending",
                "createdAt": datetime.utcnow().isoformat() + "Z",
            }
            if assigned_to:
                doc["assignedTo"] = assigned_to
            docs.append(doc)

    docs.sort(key=lambda x: x["date"])
    return docs

def _compute_plant_health(store, plant_id: str, today_local_str: str):
    """Compute real health score & breakdown based on missed schedules and delayed waterings."""
    missed_schedules = store.schedules.count_documents({
        "plantId": plant_id,
        "$or": [
            {"status": "missed"},
            {"status": {"$in": ["pending", "snoozed"]}, "date": {"$lt": f"{today_local_str}T00:00:00"}},
        ],
    })
    missed_logs = store.waterlogs.count_documents({"plantId": plant_id, "status": "missed"})
    missed_count = max(missed_schedules, missed_logs)
    delayed_count = store.waterlogs.count_documents({"plantId": plant_id, "status": "delayed"})

    consistency = max(0, min(40, 35 - (missed_count * 10) - (delayed_count * 4)))
    punctuality = max(0, min(30, 30 - (missed_count * 10) - (delayed_count * 6)))
    adherence = max(0, min(30, 30 - (missed_count * 3)))
    score = max(0, min(100, consistency + punctuality + adherence))

    if score >= 80:
        label, emoji, color = "Thriving", "🌿", "#10b981"
    elif score >= 60:
        label, emoji, color = "OK", "🌱", "#f59e0b"
    elif score >= 40:
        label, emoji, color = "Thirsty", "💧", "#f97316"
    else:
        label, emoji, color = "Critical", "!", "#ef4444"

    return {
        "score": score,
        "label": label,
        "emoji": emoji,
        "color": color,
        "breakdown": {
            "consistencyPoints": consistency,
            "punctualityPoints": punctuality,
            "adherencePoints": adherence,
        },
        "missedCount": missed_count,
        "delayedCount": delayed_count,
    }

@plant_bp.route("/catalog", methods=["GET"])
def get_catalog():
    """Returns the list of catalog plants with base water ml/L and frequency."""
    catalog = get_catalog_list()
    return jsonify({
        "catalog": catalog,
        "supportedSensorPlants": get_supported_sensor_plants(),
    })

@plant_bp.route("/care-preview", methods=["POST"])
@plant_bp.route("/ai-preview", methods=["POST"])
def care_preview():
    """Looks up plant specs from Dataset 1 (plant catalog)."""
    data = request.get_json() or {}
    name = data.get("name", "").strip()
    if not name:
        return jsonify({"error": "Plant name is required"}), 400

    pot_volume = float(data.get("potVolumeL", 2.0))
    spec = get_plant_spec(name)
    base_ml = calculate_base_water_ml(name, pot_volume)

    care_info = {
        "shortDescription": f"{spec['plantName']} care profile from dataset library.",
        "idealTempMin": 18,
        "idealTempMax": 28,
        "criticalMinTemp": 10,
        "criticalMaxTemp": 35,
        "light": "Bright indirect light",
        "humidity": "Moderate (40-60%)",
        "soilType": "Well-draining aerated potting mix",
        "wateringNeeds": f"Standard volume is {spec['waterMlPerLitre']} ml per litre of pot volume.",
        "waterMlPerPotLitre": spec["waterMlPerLitre"],
        "recommendedFrequencyPerWeek": spec["daysPerWeek"],
        "droughtTolerance": "medium",
        "overwateringSensitivity": "medium",
        "hasSensorDataset": spec.get("hasSensorDataset", False),
        "baseWaterMl": base_ml,
    }

    return jsonify({"careInfo": care_info, "spec": spec, "baseWaterMl": base_ml})

@plant_bp.route("", methods=["GET"])
@require_auth
def list_plants():
    store = get_store()
    user_id = g.user_id
    plants = list(store.plants.find({"userId": user_id, "archived": {"$ne": True}}))

    today_str = date.today().isoformat()
    summaries = []

    for plant in plants:
        p_id = str(plant["_id"])

        # Check if watered today
        today_start = datetime.utcnow().strftime("%Y-%m-%dT00:00:00Z")
        watered_today_log = store.waterlogs.find_one(
            {"plantId": p_id, "pouredAt": {"$gte": today_start}},
            sort=[("pouredAt", -1)]
        )
        is_watered_today = bool(watered_today_log)

        # Next pending schedule (backfill from plant's configured days if none exist yet)
        next_sch = store.schedules.find_one(
            {"plantId": p_id, "status": {"$in": ["pending", "snoozed"]}},
            sort=[("date", 1)]
        )
        if not next_sch:
            caretakers = list(store.caretakers.find({"plantId": p_id}))
            generated = _build_schedule_docs_for_plant(plant, p_id, user_id, caretakers)
            if generated:
                store.schedules.insert_many(generated)
                next_sch = store.schedules.find_one(
                    {"plantId": p_id, "status": {"$in": ["pending", "snoozed"]}},
                    sort=[("date", 1)]
                )

        if next_sch:
            next_watering_date_str = next_sch.get("date")
        else:
            # Default to today if none scheduled
            next_watering_date_str = datetime.now().strftime("%Y-%m-%dT08:00:00")

        today_local_str = datetime.now().strftime("%Y-%m-%d")
        is_scheduled_today = bool(
            next_watering_date_str and next_watering_date_str[:10] == today_local_str
        )
        can_water_now = (not is_watered_today) and is_scheduled_today

        # Sample a real sensor reading from Dataset 2 for this plant
        sensor_snap = get_random_sensor_reading(plant.get("name", "Jasmine"))
        base_ml = plant.get("baseWaterMl", 250)

        # Evaluate Mamdani Fuzzy Logic
        fuzzy = evaluate_fuzzy_watering(
            temp=sensor_snap["temp"],
            soil_moisture=sensor_snap["soil_moisture"],
            humidity=sensor_snap["humidity"],
            base_water_ml=base_ml
        )

        today_sugg = {
            "suggestedMl": fuzzy["suggestedWaterMl"],
            "baseMl": base_ml,
            "reason": fuzzy["reason"],
            "fuzzyFactor": fuzzy["finalFuzzyFactor"],
            "badge": fuzzy["badge"],
            "shouldSkipOrMinimal": fuzzy["shouldSkipOrMinimal"],
            "verbalSuggestion": fuzzy.get("verbalSuggestion"),
            "crispBracketText": fuzzy.get("crispBracketText"),
            "crispDeltaMl": fuzzy.get("crispDeltaMl"),
            "sensorSnapshot": fuzzy.get("sensorSnapshot"),
            "rulesFired": fuzzy.get("rulesFired"),
            "sourceDataset": sensor_snap.get("sourceDataset"),
        }

        logs = list(store.waterlogs.find({"plantId": p_id}).sort("pouredAt", -1).limit(5))
        health_data = _compute_plant_health(store, p_id, today_local_str)

        summaries.append({
            "id": p_id,
            "name": plant.get("name"),
            "emoji": plant.get("emoji", "🌿"),
            "pot": plant.get("pot", {"volumeL": 2.0}),
            "location": plant.get("location", {"city": "Botanical Garden", "lat": 0, "lon": 0}),
            "environment": plant.get("environment", "indoor"),
            "baseWaterMl": base_ml,
            "nextWateringDate": next_watering_date_str,
            "isWateredToday": is_watered_today,
            "canWaterNow": can_water_now,
            "lastWateredAt": watered_today_log.get("pouredAt") if watered_today_log else (logs[0].get("pouredAt") if logs else None),
            "todaySuggestion": today_sugg,
            "health": health_data,
            "pourDaysOfWeek": plant.get("pourDaysOfWeek", [1, 3, 5]),
            "wateringTime": plant.get("wateringTime", "08:00"),
            "hasSensorDataset": has_sensor_dataset(plant.get("name", "")),
        })

    return jsonify({"plants": summaries})

@plant_bp.route("", methods=["POST"])
@require_auth
def create_plant():
    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    if not name:
        return jsonify({"error": "Plant name is required"}), 400

    store = get_store()
    user_id = g.user_id

    # Pot volume in Litres (default 2.0L)
    raw_vol = data.get("pot", {}).get("volumeL") or data.get("potVolumeL") or 2.0
    try:
        pot_volume = float(raw_vol)
    except Exception:
        pot_volume = 2.0

    pot = {
        "volumeL": pot_volume,
        "material": data.get("pot", {}).get("material", "plastic"),
        "drainage": data.get("pot", {}).get("drainage", True),
    }

    # Calculate base water from Dataset 1
    base_water_ml = calculate_base_water_ml(name, pot_volume)
    spec = get_plant_spec(name)

    # Days per week from dataset or user
    default_days = [1, 3, 5] if spec.get("daysPerWeek", 3) >= 3 else [1, 4] if spec.get("daysPerWeek") == 2 else [1]
    pour_days = data.get("pourDaysOfWeek") or default_days

    care_info = data.get("careInfo") or {
        "shortDescription": f"{name} profile loaded from plant catalog.",
        "waterMlPerPotLitre": spec.get("waterMlPerLitre", 250),
        "recommendedFrequencyPerWeek": spec.get("daysPerWeek", 2),
        "droughtTolerance": "medium",
        "overwateringSensitivity": "medium",
    }

    day_times = data.get("dayTimes") or {}
    day_schedules = data.get("daySchedules") or []
    first_time = data.get("wateringTime") or (day_times.get(str(pour_days[0])) if pour_days else "08:00") or "08:00"
    first_date_str = data.get("firstWateringDate")

    plant_doc = {
        "userId": user_id,
        "name": name,
        "emoji": data.get("emoji", "🪴" if "tomato" in name.lower() else "🌸" if "jasmine" in name.lower() else "🌿"),
        "pot": pot,
        "careInfo": care_info,
        "baseWaterMl": base_water_ml,
        "pourDaysOfWeek": pour_days,
        "dayTimes": day_times,
        "daySchedules": day_schedules,
        "wateringTime": first_time,
        "firstWateringDate": first_date_str,
        "createdAt": datetime.utcnow().isoformat() + "Z",
    }
    res = store.plants.insert_one(plant_doc)
    plant_id = str(res.inserted_id)
    plant_doc["_id"] = plant_id

    # Caretakers / Friends
    caretakers = data.get("caretakers", [])
    saved_caretakers = []
    for ct in caretakers:
        ct_name = ct.get("name", "").strip()
        ct_email = ct.get("email", "").lower().strip()
        if ct_email:
            ct_doc = {
                "plantId": plant_id,
                "name": ct_name or "Friend",
                "email": ct_email,
                "invitedBy": user_id,
                "createdAt": datetime.utcnow().isoformat() + "Z",
            }
            store.caretakers.insert_one(ct_doc)
            saved_caretakers.append(ct_doc)

    # Create upcoming schedules for ALL user-selected watering dates and times
    schedule_docs = _build_schedule_docs_for_plant(plant_doc, plant_id, user_id, saved_caretakers)
    if schedule_docs:
        store.schedules.insert_many(schedule_docs)

    return jsonify({"plant": plant_doc, "message": "Plant created successfully!"}), 201

@plant_bp.route("/<plant_id>", methods=["GET"])
@require_auth
def get_plant_detail(plant_id: str):
    store = get_store()
    plant = store.plants.find_one({"_id": plant_id})
    if not plant:
        return jsonify({"error": "Plant not found"}), 404

    p_id = str(plant["_id"])
    caretakers = list(store.caretakers.find({"plantId": p_id}))
    for ct in caretakers:
        ct["_id"] = str(ct["_id"])

    # Fetch pending/upcoming schedules (backfill from plant's configured days if none exist)
    upcoming_schedules = list(
        store.schedules.find({"plantId": p_id, "status": {"$in": ["pending", "snoozed"]}}).sort("date", 1)
    )
    if not upcoming_schedules:
        generated = _build_schedule_docs_for_plant(plant, p_id, plant.get("userId", g.user_id), caretakers)
        if generated:
            store.schedules.insert_many(generated)
            upcoming_schedules = list(
                store.schedules.find({"plantId": p_id, "status": {"$in": ["pending", "snoozed"]}}).sort("date", 1)
            )
    for sch in upcoming_schedules:
        sch["_id"] = str(sch["_id"])

    completed_schedules = list(
        store.schedules.find({"plantId": p_id, "status": "completed"}).sort("date", -1).limit(10)
    )
    for sch in completed_schedules:
        sch["_id"] = str(sch["_id"])

    logs = list(store.waterlogs.find({"plantId": p_id}).sort("pouredAt", -1).limit(10))
    for l in logs:
        l["_id"] = str(l["_id"])

    today_start = datetime.utcnow().strftime("%Y-%m-%dT00:00:00Z")
    watered_today_log = store.waterlogs.find_one(
        {"plantId": p_id, "pouredAt": {"$gte": today_start}},
        sort=[("pouredAt", -1)]
    )
    is_watered_today = bool(watered_today_log)
    today_local_str = datetime.now().strftime("%Y-%m-%d")
    next_sch_date = upcoming_schedules[0].get("date") if upcoming_schedules else None
    is_scheduled_today = bool(next_sch_date and next_sch_date[:10] == today_local_str)

    # Sample sensor reading and evaluate fuzzy rules
    sensor_snap = get_random_sensor_reading(plant.get("name", "Jasmine"))
    base_ml = plant.get("baseWaterMl", 250)
    fuzzy = evaluate_fuzzy_watering(
        temp=sensor_snap["temp"],
        soil_moisture=sensor_snap["soil_moisture"],
        humidity=sensor_snap["humidity"],
        base_water_ml=base_ml
    )

    health_data = _compute_plant_health(store, p_id, today_local_str)

    plant["_id"] = p_id
    return jsonify({
        "plant": plant,
        "caretakers": caretakers,
        "upcomingSchedules": upcoming_schedules,
        "completedSchedules": completed_schedules,
        "recentLogs": logs,
        "isWateredToday": is_watered_today,
        "canWaterNow": (not is_watered_today) and is_scheduled_today,
        "fuzzyEvaluation": fuzzy,
        "sensorReading": sensor_snap,
        "health": health_data,
    })

@plant_bp.route("/<plant_id>/sample-sensor", methods=["POST"])
@require_auth
def sample_sensor_reading(plant_id: str):
    """Picks a new random sensor reading from Dataset 2 and evaluates the 27 Mamdani rules."""
    store = get_store()
    plant = store.plants.find_one({"_id": plant_id})
    if not plant:
        return jsonify({"error": "Plant not found"}), 404

    sensor_snap = get_random_sensor_reading(plant.get("name", "Jasmine"))
    base_ml = plant.get("baseWaterMl", 250)
    fuzzy = evaluate_fuzzy_watering(
        temp=sensor_snap["temp"],
        soil_moisture=sensor_snap["soil_moisture"],
        humidity=sensor_snap["humidity"],
        base_water_ml=base_ml
    )

    return jsonify({
        "sensorReading": sensor_snap,
        "fuzzy": fuzzy,
    })

@plant_bp.route("/<plant_id>/send-reminder", methods=["POST"])
@require_auth
def send_plant_reminder(plant_id: str):
    """Dispatches the watering reminder email with exact ml, fuzzy explanation, and crisp factor to all friends in the Care Circle."""
    store = get_store()
    data = request.get_json(silent=True) or {}

    plant = store.plants.find_one({"_id": plant_id})
    if not plant:
        return jsonify({"error": "Plant not found"}), 404

    # Build recipient list: either explicit from request, or all Care Circle caretakers, or fallback to owner
    explicit_email = data.get("email")
    explicit_name = data.get("name")

    recipients = []
    if explicit_email:
        recipients.append((explicit_email.strip().lower(), explicit_name or "Friend"))
    else:
        caretakers = list(store.caretakers.find({"plantId": str(plant["_id"])}))
        for ct in caretakers:
            em = (ct.get("email") or "").strip().lower()
            nm = (ct.get("name") or "Friend").strip()
            if em and "@" in em:
                recipients.append((em, nm))

        if not recipients:
            owner_email = (g.user.get("email") or "").strip().lower()
            owner_name = g.user.get("name", "Plant Owner")
            if owner_email:
                recipients.append((owner_email, owner_name))

    if not recipients:
        return jsonify({"error": "No valid recipient email address found in Care Circle"}), 400

    # Evaluate current fuzzy reading from Dataset 2
    sensor_snap = get_random_sensor_reading(plant.get("name", "Jasmine"))
    base_ml = plant.get("baseWaterMl", 250)
    fuzzy = evaluate_fuzzy_watering(
        temp=sensor_snap["temp"],
        soil_moisture=sensor_snap["soil_moisture"],
        humidity=sensor_snap["humidity"],
        base_water_ml=base_ml
    )

    sent_results = []
    delivered_emails = []

    for rec_email, rec_name in recipients:
        res = send_watering_reminder_email(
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
        delivered = res.get("delivered", False)
        if delivered:
            delivered_emails.append(rec_email)
        sent_results.append({
            "email": rec_email,
            "name": rec_name,
            "delivered": delivered,
        })

    # Record dispatch timestamp on plant doc
    now_iso = datetime.utcnow().isoformat() + "Z"
    store.plants.update_one({"_id": plant["_id"]}, {"$set": {"lastReminderSentAt": now_iso}})

    delivered_target = ", ".join(delivered_emails) if delivered_emails else ", ".join([r[0] for r in recipients])

    return jsonify({
        "success": True,
        "message": f"Watering reminder sent successfully to {delivered_target}!",
        "delivered": len(delivered_emails) > 0,
        "deliveredEmails": delivered_emails,
        "recipients": sent_results,
        "suggestedMl": fuzzy["suggestedWaterMl"],
        "baseMl": base_ml,
        "crispFactor": fuzzy["finalFuzzyFactor"],
        "verbalSuggestion": fuzzy["verbalSuggestion"],
        "reason": fuzzy["reason"],
        "sensorSnapshot": fuzzy["sensorSnapshot"],
    })

@plant_bp.route("/<plant_id>/water-now", methods=["POST"])
@require_auth
def water_plant_now(plant_id: str):
    store = get_store()
    data = request.get_json() or {}

    plant = store.plants.find_one({"_id": plant_id})
    if not plant:
        return jsonify({"error": "Plant not found"}), 404

    p_id = str(plant["_id"])
    person_name = (data.get("personName") or g.user.get("name") or "Sophia Miller").strip()
    amount_ml = data.get("amountMl") or plant.get("baseWaterMl", 250)
    try:
        amount_ml = int(amount_ml)
    except Exception:
        amount_ml = plant.get("baseWaterMl", 250)

    notes = data.get("notes") or f"Watered by {person_name}"

    # Sample reading for log
    sensor_snap = get_random_sensor_reading(plant.get("name", "Jasmine"))
    now_iso = datetime.utcnow().isoformat() + "Z"

    log_doc = {
        "plantId": p_id,
        "userId": g.user_id,
        "amountMl": amount_ml,
        "baseAmountMl": plant.get("baseWaterMl", 250),
        "personName": person_name,
        "pouredBy": person_name,
        "status": "poured",
        "pouredAt": now_iso,
        "notes": notes,
        "sensorSnapshot": sensor_snap,
    }
    res = store.waterlogs.insert_one(log_doc)
    log_doc["_id"] = str(res.inserted_id)

    return jsonify({
        "message": f"Successfully recorded {amount_ml} ml poured by {person_name}!",
        "log": log_doc,
    })

@plant_bp.route("/<plant_id>", methods=["DELETE"])
@require_auth
def delete_plant(plant_id: str):
    store = get_store()
    plant = store.plants.find_one({"_id": plant_id})
    if not plant:
        return jsonify({"error": "Plant not found"}), 404

    p_id_str = str(plant["_id"])
    store.plants.delete_one({"_id": plant["_id"]})
    store.schedules.delete_many({"plantId": p_id_str})
    store.waterlogs.delete_many({"plantId": p_id_str})
    store.caretakers.delete_many({"plantId": p_id_str})

    return jsonify({"message": f"Plant deleted successfully.", "deletedId": p_id_str}), 200
