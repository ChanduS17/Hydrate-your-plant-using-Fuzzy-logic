import os
from dotenv import load_dotenv
from dataset_store import get_store

# Load .env from workspace root and backend directory
load_dotenv()
backend_env_path = os.path.join(os.path.dirname(__file__), ".env")
if os.path.exists(backend_env_path):
    load_dotenv(backend_env_path, override=True)


class Config:
    PORT = int(os.getenv("PORT", 5055))
    APP_URL = os.getenv("APP_URL", "http://localhost:5173")
    JWT_SECRET = os.getenv("JWT_SECRET", "super_secret_plant_companion_key_2026")
    JWT_EXPIRES_DAYS = int(os.getenv("JWT_EXPIRES_DAYS", 7))
    WEATHER_PROVIDER = os.getenv("WEATHER_PROVIDER", "open-meteo")
    OPENWEATHERMAP_API_KEY = os.getenv("OPENWEATHERMAP_API_KEY", "").strip()
    SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com")
    SMTP_PORT = int(os.getenv("SMTP_PORT", 465))
    SMTP_USER = os.getenv("SMTP_USER", "sm3590357@gmail.com")
    SMTP_PASS = os.getenv("SMTP_PASS", "xarpndqoabkvhawt")
    EMAIL_FROM = os.getenv("EMAIL_FROM", '"Hydrate your plant using fuzzy logic" <sm3590357@gmail.com>')
