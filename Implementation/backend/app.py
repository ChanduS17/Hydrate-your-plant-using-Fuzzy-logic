import os
import sys
import threading
import time
from datetime import datetime
from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS
from config import Config, get_store
from routes.auth_routes import auth_bp
from routes.plant_routes import plant_bp
from routes.schedule_routes import schedule_bp
from seed import seed_database
from services.sensor_service import get_random_sensor_reading
from fuzzy.engine import evaluate_fuzzy_watering
from services.email_service import send_watering_reminder_email

_scheduler_started = False

def start_background_reminder_scheduler():
    """Background thread checking every 30 seconds for due watering reminders to auto-dispatch emails."""
    global _scheduler_started
    if _scheduler_started:
        return
    _scheduler_started = True

    def loop():
        print("[Scheduler] Background Care Circle Reminder Dispatcher started.")
        while True:
            try:
                time.sleep(30)
                store = get_store()
                now = datetime.now()
                today_str = now.strftime("%Y-%m-%d")
                current_time_str = now.strftime("%H:%M")
                # 0=Sun, 1=Mon, ..., 6=Sat to match DAYS_OF_WEEK
                current_weekday = (now.weekday() + 1) % 7

                plants = list(store.plants.find({"archived": {"$ne": True}}))
                for plant in plants:
                    p_id = str(plant["_id"])
                    pour_days = plant.get("pourDaysOfWeek", [])

                    # Check if today is a scheduled watering day or firstWateringDate
                    first_date = plant.get("firstWateringDate")
                    is_due_day = (current_weekday in pour_days) or (first_date == today_str)
                    if not is_due_day:
                        continue

                    # Find scheduled time for today
                    day_times = plant.get("dayTimes") or {}
                    scheduled_time = day_times.get(str(current_weekday)) or plant.get("wateringTime") or "08:00"

                    # Check if current time has reached or passed scheduled time today
                    reminder_key = f"{today_str}_{scheduled_time}"
                    if current_time_str >= scheduled_time:
                        if plant.get("lastAutoReminderKey") != reminder_key:
                            caretakers = list(store.caretakers.find({"plantId": p_id}))
                            recipients = [
                                (ct.get("email").strip().lower(), ct.get("name", "Friend").strip())
                                for ct in caretakers
                                if ct.get("email") and "@" in ct.get("email")
                            ]
                            if not recipients and plant.get("userId"):
                                owner = store.users.find_one({"_id": plant["userId"]})
                                if owner and owner.get("email"):
                                    recipients = [(owner["email"].strip().lower(), owner.get("name", "Plant Owner"))]

                            if recipients:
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
                                store.plants.update_one(
                                    {"_id": plant["_id"]},
                                    {"$set": {
                                        "lastAutoReminderKey": reminder_key,
                                        "lastReminderSentAt": datetime.utcnow().isoformat() + "Z"
                                    }}
                                )
                                print(f"[Scheduler] Auto-dispatched reminder for {plant.get('name')} to {recipients} at {current_time_str}")
            except Exception as e:
                print(f"[Scheduler] Background dispatch error: {e}")

    t = threading.Thread(target=loop, daemon=True)
    t.start()

def create_app():
    client_dist = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "client", "dist"))
    if not os.path.exists(client_dist):
        client_dist = os.path.abspath(os.path.join(os.getcwd(), "client", "dist"))

    app = Flask(__name__, static_folder=client_dist if os.path.exists(client_dist) else None)
    CORS(app, resources={r"/api/*": {"origins": "*"}}, supports_credentials=True)

    # Register blueprints
    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(plant_bp, url_prefix="/api/plants")
    app.register_blueprint(schedule_bp, url_prefix="/api/schedules")

    @app.route("/", defaults={"path": ""})
    @app.route("/<path:path>")
    def serve_app(path):
        if path.startswith("api/"):
            return jsonify({"error": "Endpoint not found"}), 404

        if path and os.path.exists(client_dist):
            target_path = os.path.join(client_dist, path)
            if os.path.isfile(target_path):
                return send_from_directory(client_dist, path)

        index_file = os.path.join(client_dist, "index.html")
        if os.path.exists(index_file):
            return send_from_directory(client_dist, "index.html")

        return jsonify({
            "status": "ok",
            "service": "Plant Care Fuzzy Logic Companion API",
            "message": "Backend server is running on port 5055.",
        })

    @app.route("/api/health", methods=["GET"])
    def health():
        return jsonify({
            "status": "ok",
            "service": "Plant Care Fuzzy Logic Companion API",
            "framework": "Flask + CSV Datasets",
            "python_version": sys.version.split()[0],
        })

    @app.route("/api/seed", methods=["POST"])
    def trigger_seed():
        seed_database()
        return jsonify({"message": "Sample plant records initialized from CSV datasets."})

    # Populate initial dataset records on startup if empty
    store = get_store()
    if store.users.count_documents({}) == 0:
        print("[App] Initializing sample plant records from CSV datasets...")
        seed_database()

    # Start automatic background reminder scheduler
    start_background_reminder_scheduler()

    return app

app = create_app()

if __name__ == "__main__":
    port = Config.PORT
    print(f"Plant Care Companion Flask server running on http://127.0.0.1:{port}")
    app.run(host="0.0.0.0", port=port, debug=True)
