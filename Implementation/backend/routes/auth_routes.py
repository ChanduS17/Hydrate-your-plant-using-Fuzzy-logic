from flask import Blueprint, request, jsonify, g
import bcrypt
import jwt
from datetime import datetime, timedelta
import secrets
from config import get_store, Config
from middleware.auth import require_auth

auth_bp = Blueprint("auth", __name__)

def generate_token(user_id: str, email: str = "") -> str:
    payload = {
        "userId": user_id,
        "email": email,
        "exp": datetime.utcnow() + timedelta(days=Config.JWT_EXPIRES_DAYS),
        "iat": datetime.utcnow(),
    }
    return jwt.encode(payload, Config.JWT_SECRET, algorithm="HS256")

@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").lower().strip()
    password = data.get("password") or ""

    if not name or not email or len(password) < 6:
        return jsonify({"error": "Name, valid email, and password (min 6 chars) are required"}), 400

    store = get_store()
    if store.users.find_one({"email": email}):
        return jsonify({"error": "An account with this email address already exists"}), 400

    salt = bcrypt.gensalt(10)
    password_hash = bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")

    user_doc = {
        "name": name,
        "email": email,
        "passwordHash": password_hash,
        "timezone": data.get("timezone", "UTC"),
        "reminderTime": data.get("reminderTime", "08:00"),
        "createdAt": datetime.utcnow().isoformat() + "Z",
    }
    res = store.users.insert_one(user_doc)
    user_id = str(res.inserted_id)

    token = generate_token(user_id, email)
    return jsonify({
        "message": "Account created successfully",
        "token": token,
        "user": {
            "id": user_id,
            "name": name,
            "email": email,
            "timezone": user_doc["timezone"],
            "reminderTime": user_doc["reminderTime"],
        },
    }), 201

@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json() or {}
    email = (data.get("email") or "").lower().strip()
    password = data.get("password") or ""

    store = get_store()
    user = store.users.find_one({"email": email})
    if not user:
        return jsonify({"error": "Invalid email or password"}), 401

    if not bcrypt.checkpw(password.encode("utf-8"), user["passwordHash"].encode("utf-8")):
        return jsonify({"error": "Invalid email or password"}), 401

    user_id = str(user["_id"])
    token = generate_token(user_id, email)
    return jsonify({
        "message": "Logged in successfully",
        "token": token,
        "user": {
            "id": user_id,
            "name": user["name"],
            "email": user["email"],
            "timezone": user.get("timezone", "UTC"),
            "reminderTime": user.get("reminderTime", "08:00"),
        },
    })

@auth_bp.route("/me", methods=["GET"])
@require_auth
def get_me():
    user = g.user
    return jsonify({
        "user": {
            "id": str(user["_id"]),
            "name": user["name"],
            "email": user["email"],
            "timezone": user.get("timezone", "UTC"),
            "reminderTime": user.get("reminderTime", "08:00"),
        }
    })

@auth_bp.route("/profile", methods=["PUT"])
@require_auth
def update_profile():
    data = request.get_json() or {}
    store = get_store()
    updates = {}
    if "name" in data and data["name"]:
        updates["name"] = data["name"].strip()
    if "email" in data and data["email"]:
        new_email = data["email"].lower().strip()
        if "@" not in new_email or "." not in new_email.split("@")[-1]:
            return jsonify({"error": "Please enter a valid email address"}), 400
        existing = store.users.find_one({"email": new_email, "_id": {"$ne": g.user["_id"]}})
        if existing:
            return jsonify({"error": "That email address is already registered to another account"}), 400
        updates["email"] = new_email
    if "timezone" in data:
        updates["timezone"] = data["timezone"].strip()
    if "reminderTime" in data:
        updates["reminderTime"] = data["reminderTime"].strip()

    if updates:
        store.users.update_one({"_id": g.user["_id"]}, {"$set": updates})

    user = store.users.find_one({"_id": g.user["_id"]})
    return jsonify({
        "message": "Profile updated",
        "user": {
            "id": str(user["_id"]),
            "name": user["name"],
            "email": user["email"],
            "timezone": user.get("timezone", "UTC"),
            "reminderTime": user.get("reminderTime", "08:00"),
        }
    })


@auth_bp.route("/caretakers", methods=["GET"])
@require_auth
def list_user_caretakers():
    """Return all plants owned by the user and all friends included in their Care Circle."""
    store = get_store()
    plants = list(store.plants.find({"userId": g.user_id, "archived": {"$ne": True}}))
    plant_map = {}
    plant_options = []
    for p in plants:
        p_id = str(p["_id"])
        plant_map[p_id] = {"name": p.get("name", "Plant"), "emoji": p.get("emoji", "🌿")}
        plant_options.append({"id": p_id, "name": p.get("name", "Plant"), "emoji": p.get("emoji", "🌿")})

    caretakers = list(store.caretakers.find({"plantId": {"$in": list(plant_map.keys())}}))
    items = []
    for ct in caretakers:
        p_info = plant_map.get(ct.get("plantId"), {"name": "Plant", "emoji": "🌿"})
        items.append({
            "_id": str(ct["_id"]),
            "plantId": ct.get("plantId"),
            "plantName": p_info["name"],
            "plantEmoji": p_info["emoji"],
            "name": ct.get("name", "Friend"),
            "email": ct.get("email", ""),
        })

    return jsonify({"caretakers": items, "plants": plant_options})


@auth_bp.route("/caretakers", methods=["POST"])
@require_auth
def add_user_caretaker():
    """Add a friend email to one of the user's plants."""
    data = request.get_json() or {}
    plant_id = (data.get("plantId") or "").strip()
    name = (data.get("name") or "Friend").strip()
    email = (data.get("email") or "").lower().strip()

    if not plant_id or not email or "@" not in email:
        return jsonify({"error": "Valid plant selection and friend email address are required"}), 400

    store = get_store()
    plant = store.plants.find_one({"_id": plant_id})
    if not plant or str(plant.get("userId")) != g.user_id:
        return jsonify({"error": "Plant not found"}), 404

    doc = {
        "plantId": str(plant["_id"]),
        "name": name or "Friend",
        "email": email,
        "invitedBy": g.user_id,
        "createdAt": datetime.utcnow().isoformat() + "Z",
    }
    res = store.caretakers.insert_one(doc)
    return jsonify({
        "caretaker": {
            "_id": str(res.inserted_id),
            "plantId": doc["plantId"],
            "plantName": plant.get("name", "Plant"),
            "plantEmoji": plant.get("emoji", "🌿"),
            "name": doc["name"],
            "email": doc["email"],
        },
        "message": f"Added {doc['email']} to {plant.get('name', 'plant')} Care Circle!",
    }), 201


@auth_bp.route("/caretakers/<ct_id>", methods=["PUT"])
@require_auth
def update_user_caretaker(ct_id: str):
    """Edit a friend's name or email ID."""
    data = request.get_json() or {}
    store = get_store()
    ct = store.caretakers.find_one({"_id": ct_id})
    if not ct:
        return jsonify({"error": "Friend not found"}), 404

    updates = {}
    if "name" in data and data["name"]:
        updates["name"] = data["name"].strip()
    if "email" in data:
        new_email = (data["email"] or "").lower().strip()
        if not new_email or "@" not in new_email:
            return jsonify({"error": "Please enter a valid email address"}), 400
        updates["email"] = new_email

    if updates:
        store.caretakers.update_one({"_id": ct["_id"]}, {"$set": updates})

    updated = store.caretakers.find_one({"_id": ct["_id"]})
    return jsonify({
        "caretaker": {
            "_id": str(updated["_id"]),
            "plantId": updated.get("plantId"),
            "name": updated.get("name", "Friend"),
            "email": updated.get("email", ""),
        },
        "message": f"Updated friend email to {updated.get('email')}",
    })


@auth_bp.route("/caretakers/<ct_id>", methods=["DELETE"])
@require_auth
def delete_user_caretaker(ct_id: str):
    """Remove a friend email from the Care Circle."""
    store = get_store()
    res = store.caretakers.delete_one({"_id": ct_id})
    if res.deleted_count == 0:
        return jsonify({"error": "Friend not found"}), 404
    return jsonify({"message": "Friend removed from Care Circle"})

@auth_bp.route("/forgot-password", methods=["POST"])
def forgot_password():
    data = request.get_json() or {}
    email = (data.get("email") or "").lower().strip()
    store = get_store()
    user = store.users.find_one({"email": email})
    if user:
        reset_token = secrets.token_hex(20)
        store.users.update_one(
            {"_id": user["_id"]},
            {"$set": {"resetPasswordToken": reset_token, "resetPasswordExpires": (datetime.utcnow() + timedelta(hours=1)).isoformat() + "Z"}}
        )
        print(f"[Auth] Generated password reset token for {email}: {reset_token}")

    return jsonify({"message": "If that email is registered, reset instructions have been dispatched."})

@auth_bp.route("/smtp-status", methods=["GET"])
def get_smtp_status_route():
    from services.email_service import get_smtp_status
    status = get_smtp_status()
    return jsonify(status)

@auth_bp.route("/smtp-config", methods=["POST"])
@require_auth
def save_smtp_config_route():
    from services.email_service import configure_smtp, verify_smtp, get_smtp_status
    data = request.get_json() or {}
    configure_smtp(data)
    verify_res = verify_smtp()
    status = get_smtp_status()
    return jsonify({
        "message": verify_res.get("message", "SMTP settings updated"),
        "verified": verify_res.get("success", False),
        "isEthereal": verify_res.get("isEthereal", False),
        "status": status,
    })

@auth_bp.route("/test-email", methods=["POST"])
@require_auth
def send_test_email_route():
    from services.email_service import send_test_email
    data = request.get_json() or {}
    to_email = (data.get("toEmail") or data.get("email") or g.user.get("email") or "").strip()
    if not to_email:
        return jsonify({"error": "Recipient email address is required"}), 400
    res = send_test_email(to_email)
    return jsonify(res)
