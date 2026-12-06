import bcrypt
from datetime import datetime, timedelta
from config import get_store

def seed_database():
    store = get_store()
    print("Initializing sample plant records from CSV datasets...")

    # Clear existing runtime collections
    store.users.delete_many({})
    store.plants.delete_many({})
    store.caretakers.delete_many({})
    store.schedules.delete_many({})
    store.waterlogs.delete_many({})
    store.achievements.delete_many({})

    # Demo user account
    salt = bcrypt.gensalt(10)
    password_hash = bcrypt.hashpw("password123".encode("utf-8"), salt).decode("utf-8")

    user_res = store.users.insert_one({
        "name": "Sophia Miller",
        "email": "sophia@example.com",
        "passwordHash": password_hash,
        "timezone": "Europe/Zurich",
        "reminderTime": "08:00",
        "createdAt": datetime.utcnow().isoformat() + "Z",
    })
    user_id = str(user_res.inserted_id)
    print("Created demo user: Sophia Miller (sophia@example.com)")

    now = datetime.utcnow()
    now_local = datetime.now()
    current_weekday = (now_local.weekday() + 1) % 7

    # Jasmine (healthy, due today)
    jasmine_days = sorted(list({current_weekday, (current_weekday + 2) % 7, (current_weekday + 5) % 7}))
    jasmine_res = store.plants.insert_one({
        "userId": user_id,
        "name": "Jasmine",
        "emoji": "🌸",
        "pot": {"volumeL": 2.0, "material": "plastic", "drainage": True},
        "careInfo": {
            "shortDescription": "Jasmine is an aromatic plant known for sweet-scented blossoms and lush green foliage.",
            "waterMlPerPotLitre": 220,
            "recommendedFrequencyPerWeek": 3,
            "droughtTolerance": "medium",
            "overwateringSensitivity": "medium",
            "hasSensorDataset": True,
        },
        "baseWaterMl": 440,  # 220 ml/L * 2.0L
        "pourDaysOfWeek": jasmine_days,
        "wateringTime": "08:00",
        "createdAt": now.isoformat() + "Z",
    })
    jasmine_id = str(jasmine_res.inserted_id)

    # Tomato (healthy, scheduled in 3 days)
    tomato_days = [(current_weekday + 3) % 7, (current_weekday + 6) % 7]
    tomato_res = store.plants.insert_one({
        "userId": user_id,
        "name": "Tomato",
        "emoji": "🍅",
        "pot": {"volumeL": 3.0, "material": "terracotta", "drainage": True},
        "careInfo": {
            "shortDescription": "Solanum lycopersicum (Tomato) is a sun-loving plant requiring consistent hydration for fruit development.",
            "waterMlPerPotLitre": 280,
            "recommendedFrequencyPerWeek": 2,
            "droughtTolerance": "low",
            "overwateringSensitivity": "high",
            "hasSensorDataset": True,
        },
        "baseWaterMl": 840,  # 280 ml/L * 3.0L
        "pourDaysOfWeek": tomato_days,
        "wateringTime": "08:00",
        "createdAt": now.isoformat() + "Z",
    })
    tomato_id = str(tomato_res.inserted_id)

    # Monstera (includes missed and delayed history for health scoring)
    monstera_days = [(current_weekday + 2) % 7, (current_weekday + 5) % 7]
    monstera_res = store.plants.insert_one({
        "userId": user_id,
        "name": "Monstera",
        "emoji": "🌿",
        "pot": {"volumeL": 2.5, "material": "ceramic", "drainage": True},
        "careInfo": {
            "shortDescription": "Monstera deliciosa tropical foliage profile.",
            "waterMlPerPotLitre": 170,
            "recommendedFrequencyPerWeek": 2,
            "droughtTolerance": "medium",
            "overwateringSensitivity": "medium",
            "hasSensorDataset": False,
        },
        "baseWaterMl": 425,  # 170 ml/L * 2.5L
        "pourDaysOfWeek": monstera_days,
        "wateringTime": "08:00",
        "createdAt": now.isoformat() + "Z",
    })
    monstera_id = str(monstera_res.inserted_id)
    print("Created sample plants: Jasmine, Tomato, and Monstera.")

    # Caretakers
    store.caretakers.insert_many([
        {
            "plantId": jasmine_id,
            "name": "Alex Carter",
            "email": "alex.carter@example.com",
            "invitedBy": user_id,
            "createdAt": (now - timedelta(days=10)).isoformat() + "Z",
        },
        {
            "plantId": tomato_id,
            "name": "Sam Patel",
            "email": "sam.patel@example.com",
            "invitedBy": user_id,
            "createdAt": (now - timedelta(days=8)).isoformat() + "Z",
        },
        {
            "plantId": monstera_id,
            "name": "Alex Carter",
            "email": "alex.carter@example.com",
            "invitedBy": user_id,
            "createdAt": (now - timedelta(days=9)).isoformat() + "Z",
        },
    ])
    print("Created Care Circle contacts (Alex Carter, Sam Patel).")

    # Upcoming watering schedules
    for p_id_seed, p_days, p_base, p_caretaker in [
        (jasmine_id, jasmine_days, 440, "Alex Carter"),
        (tomato_id, tomato_days, 840, "Sam Patel"),
        (monstera_id, monstera_days, 425, "Alex Carter"),
    ]:
        for d in p_days:
            offset = (d - current_weekday + 7) % 7
            target_dt = now_local + timedelta(days=offset)
            store.schedules.insert_one({
                "plantId": p_id_seed,
                "userId": user_id,
                "date": target_dt.strftime("%Y-%m-%dT08:00:00"),
                "dayIndex": d,
                "baseMl": p_base,
                "suggestedMl": p_base,
                "fuzzyFactor": 1.0,
                "assignedTo": {"name": p_caretaker},
                "status": "pending",
                "createdAt": now.isoformat() + "Z",
            })

    # Record 1 missed schedule 2 days ago for Monstera
    missed_dt = now_local - timedelta(days=2)
    store.schedules.insert_one({
        "plantId": monstera_id,
        "userId": user_id,
        "date": missed_dt.strftime("%Y-%m-%dT08:00:00"),
        "dayIndex": (missed_dt.weekday() + 1) % 7,
        "baseMl": 425,
        "suggestedMl": 425,
        "fuzzyFactor": 1.0,
        "assignedTo": {"name": "Alex Carter"},
        "status": "missed",
        "createdAt": (now - timedelta(days=5)).isoformat() + "Z",
    })

    # Historical watering logs
    store.waterlogs.insert_many([
        {
            "plantId": jasmine_id,
            "userId": user_id,
            "amountMl": 440,
            "baseAmountMl": 440,
            "personName": "Sophia Miller",
            "pouredBy": "Sophia Miller",
            "status": "poured",
            "pouredAt": (now - timedelta(days=2)).isoformat() + "Z",
            "notes": "Regular schedule watering (On time)",
        },
        {
            "plantId": tomato_id,
            "userId": user_id,
            "amountMl": 840,
            "baseAmountMl": 840,
            "personName": "Sam Patel",
            "pouredBy": "Sam Patel",
            "status": "poured",
            "pouredAt": (now - timedelta(days=3)).isoformat() + "Z",
            "notes": "Watered by friend Sam Patel (On time)",
        },
        {
            "plantId": monstera_id,
            "userId": user_id,
            "amountMl": 0,
            "baseAmountMl": 425,
            "personName": "System",
            "pouredBy": "Missed",
            "status": "missed",
            "pouredAt": (now - timedelta(days=2)).isoformat() + "Z",
            "notes": "Missed scheduled watering (2 days ago)",
        },
        {
            "plantId": monstera_id,
            "userId": user_id,
            "amountMl": 425,
            "baseAmountMl": 425,
            "personName": "Alex Carter",
            "pouredBy": "Alex Carter",
            "status": "delayed",
            "pouredAt": (now - timedelta(days=5)).isoformat() + "Z",
            "notes": "Delayed watering (18 hours late after reminder)",
        },
    ])
    print("Dataset records initialized (sophia@example.com / password123).")

if __name__ == "__main__":
    seed_database()
