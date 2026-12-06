import os
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from typing import List, Dict, Any, Optional

# System-wide Master SMTP Credentials for plant care notifications
SYSTEM_SMTP_USER = "sm3590357@gmail.com"
SYSTEM_SMTP_PASS = "xarpndqoabkvhawt"
SYSTEM_SMTP_HOST = "smtp.gmail.com"
SYSTEM_SMTP_PORT = 465
SYSTEM_SMTP_SERVICE = "gmail"
SYSTEM_EMAIL_FROM = '"Plant Care Companion" <sm3590357@gmail.com>'

_runtime_smtp: Dict[str, Any] = {}

def get_effective_config() -> Dict[str, Any]:
    service = (_runtime_smtp.get("service") or os.getenv("SMTP_SERVICE") or SYSTEM_SMTP_SERVICE).strip()
    host = (_runtime_smtp.get("host") or os.getenv("SMTP_HOST") or SYSTEM_SMTP_HOST).strip()
    try:
        raw_port = _runtime_smtp.get("port") or os.getenv("SMTP_PORT") or SYSTEM_SMTP_PORT
        port = int(raw_port)
    except Exception:
        port = SYSTEM_SMTP_PORT

    raw_user = _runtime_smtp.get("user") or os.getenv("SMTP_USER") or SYSTEM_SMTP_USER
    user = raw_user.strip()

    raw_pass = _runtime_smtp.get("pass") or os.getenv("SMTP_PASS") or SYSTEM_SMTP_PASS
    password = raw_pass.replace(" ", "").strip()

    from_addr = (_runtime_smtp.get("from") or os.getenv("EMAIL_FROM") or SYSTEM_EMAIL_FROM).strip()
    if user and "@" in user and not from_addr:
        from_addr = f'"Plant Care Companion" <{user}>'

    return {
        "service": service,
        "host": host,
        "port": port,
        "user": user,
        "pass": password,
        "from": from_addr,
        "configured": bool(user and password),
    }

def configure_smtp(settings: Dict[str, Any]) -> None:
    global _runtime_smtp
    _runtime_smtp = {**settings}

def get_smtp_status() -> Dict[str, Any]:
    cfg = get_effective_config()
    masked_user = ""
    if cfg["user"]:
        if "@" in cfg["user"]:
            u, d = cfg["user"].split("@", 1)
            masked_user = f"{u[:2]}***@{d}"
        else:
            masked_user = f"{cfg['user'][:2]}***"

    return {
        "configured": cfg["configured"],
        "service": cfg["service"],
        "host": cfg["host"],
        "port": cfg["port"],
        "user": masked_user,
        "from": cfg["from"],
        "isMasterActive": True,
        "masterEmail": SYSTEM_SMTP_USER,
    }

def _send_smtp_mail(to_email: str, subject: str, html_body: str, text_body: str = "") -> bool:
    cfg = get_effective_config()
    if not cfg["configured"]:
        print(f"[Email] No live SMTP credentials configured. Simulated email to {to_email}: '{subject}'")
        return False

    msg = MIMEMultipart("alternative")
    msg["From"] = cfg["from"]
    msg["To"] = to_email
    msg["Subject"] = subject

    if text_body:
        msg.attach(MIMEText(text_body, "plain", "utf-8"))
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    primary_port = cfg["port"]
    backup_port = 587 if primary_port == 465 else 465

    for port in [primary_port, backup_port]:
        try:
            if port == 465:
                with smtplib.SMTP_SSL(cfg["host"], 465, timeout=12) as server:
                    server.login(cfg["user"], cfg["pass"])
                    server.send_message(msg)
                    return True
            else:
                with smtplib.SMTP(cfg["host"], port, timeout=12) as server:
                    server.ehlo()
                    server.starttls()
                    server.ehlo()
                    server.login(cfg["user"], cfg["pass"])
                    server.send_message(msg)
                    return True
        except Exception as e:
            print(f"[Email] Attempt on port {port} failed: {e}")
            continue

    return False

def verify_smtp_connection(settings: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    if settings:
        configure_smtp(settings)
    cfg = get_effective_config()
    if not cfg["configured"]:
        return {"success": False, "message": "SMTP not configured"}

    try:
        if cfg["port"] == 465:
            with smtplib.SMTP_SSL(cfg["host"], cfg["port"], timeout=8) as server:
                server.login(cfg["user"], cfg["pass"])
        else:
            with smtplib.SMTP(cfg["host"], cfg["port"], timeout=8) as server:
                server.starttls()
                server.login(cfg["user"], cfg["pass"])
        return {"success": True, "message": "SMTP connection verified successfully!"}
    except Exception as e:
        return {"success": False, "message": f"SMTP error: {e}"}

def send_test_email(to_email: str) -> Dict[str, Any]:
    subject = "Test Notification - Hydrate your plant using fuzzy logic"
    html_body = f"""
    <div style="font-family: -apple-system, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e7e5e4; border-radius: 12px; background: #ffffff;">
      <h2 style="color: #065f46; margin-top: 0;">Email Delivery Verified</h2>
      <p>Your email notification setup is working as expected.</p>
      <div style="margin-top: 20px; padding: 12px; background: #f0fdf4; border-radius: 8px; font-size: 12px; color: #166534;">
        Recipient: {to_email} &bull; Status: Active
      </div>
    </div>
    """
    delivered = _send_smtp_mail(to_email, subject, html_body, f"Test Notification. Delivery verified for {to_email}.")
    return {"success": True, "message": f"Test email sent to {to_email}!", "delivered": delivered}

def send_watering_reminder_email(
    recipient_email: str,
    recipient_name: str,
    plant_name: str,
    plant_emoji: str,
    suggested_ml: int,
    base_ml: int,
    crisp_factor: float,
    verbal_suggestion: str,
    reason: str,
    sensor_snapshot: Dict[str, Any],
    app_url: str = "http://localhost:5173"
) -> Dict[str, Any]:
    """
    Sends the watering reminder containing:
    - Total water quantity (ml)
    - Word explanation based on Fuzzy Logic
    - Crisp factor and sensor values
    - Prompt for the user to log in to the application and record watering
    """
    subject = f"Watering Reminder: {plant_name} - {suggested_ml} ml recommended"
    temp = sensor_snapshot.get("temp", 24.0)
    sm = sensor_snapshot.get("soilMoisture", 40.0)
    hum = sensor_snapshot.get("humidity", 50.0)

    html_body = f"""
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 540px; margin: 0 auto; padding: 28px; border: 1px solid #e2e8f0; border-radius: 16px; background: #ffffff; color: #1e293b;">
      <div style="text-align: center; margin-bottom: 20px;">
        <span style="font-size: 42px;">{plant_emoji}</span>
        <h2 style="color: #065f46; margin: 8px 0 4px 0; font-size: 22px;">Watering Reminder for {plant_name}</h2>
        <p style="color: #64748b; font-size: 13px; margin: 0;">Evaluated via Mamdani Fuzzy Inference System</p>
      </div>

      <p style="font-size: 14px; line-height: 1.6;">Hello <strong>{recipient_name}</strong>,</p>
      <p style="font-size: 14px; line-height: 1.6; color: #475569;">
        It is time to water <strong>{plant_name}</strong>! Based on sensor readings and fuzzy logic evaluation, here are your watering instructions:
      </p>

      <!-- TOTAL WATER QUANTITY BOX -->
      <div style="background: #f0fdf4; border: 2px solid #86efac; border-radius: 12px; padding: 20px; text-align: center; margin: 20px 0;">
        <div style="font-size: 12px; font-weight: bold; color: #166534; text-transform: uppercase; letter-spacing: 0.5px;">Recommended Watering Volume</div>
        <div style="font-size: 38px; font-weight: 900; color: #065f46; margin: 6px 0;">{suggested_ml} ml</div>
        <div style="font-size: 13px; font-weight: 600; color: #15803d;">{verbal_suggestion}</div>
      </div>

      <!-- FUZZY LOGIC & SENSOR DETAILS -->
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; margin: 18px 0; font-size: 13px; color: #334155;">
        <div style="font-size: 11px; font-weight: bold; color: #065f46; text-transform: uppercase; margin-bottom: 10px;">Fuzzy Logic Inference Details</div>
        
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 12px;">
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 6px 0; color: #64748b;">Soil Moisture:</td>
            <td style="padding: 6px 0; font-weight: bold; text-align: right;">{sm}%</td>
          </tr>
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 6px 0; color: #64748b;">Temperature:</td>
            <td style="padding: 6px 0; font-weight: bold; text-align: right;">{temp}°C</td>
          </tr>
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 6px 0; color: #64748b;">Relative Humidity:</td>
            <td style="padding: 6px 0; font-weight: bold; text-align: right;">{hum}%</td>
          </tr>
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 6px 0; color: #64748b;">Base Water (1L pot calculation):</td>
            <td style="padding: 6px 0; font-weight: bold; text-align: right;">{base_ml} ml</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #065f46; font-weight: bold;">Fuzzy Multiplier (Crisp Value):</td>
            <td style="padding: 6px 0; font-weight: bold; color: #065f46; text-align: right;">{crisp_factor:.2f}x</td>
          </tr>
        </table>

        <div style="padding: 10px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; color: #475569; font-size: 12px; line-height: 1.5;">
          <strong>Explanation:</strong> {reason}
        </div>
      </div>

      <!-- CALL TO ACTION / LOGIN INSTRUCTION -->
      <div style="background: #fffbeb; border: 1px solid #fde68a; border-radius: 12px; padding: 14px; margin: 20px 0; text-align: center;">
        <p style="font-size: 13px; color: #92400e; margin: 0 0 10px 0; font-weight: 600;">
          Please log into the application once you have watered the plant so it will be recorded under your name:
        </p>
        <a href="{app_url}" style="display: inline-block; padding: 10px 22px; background: #059669; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 13px;">Log In to Record Watering</a>
      </div>

      <p style="font-size: 11px; color: #94a3b8; text-align: center; margin-top: 24px;">
        Hydrate your plant using fuzzy logic
      </p>
    </div>
    """

    text_body = (
        f"Watering Reminder for {plant_name}: Suggested {suggested_ml} ml (Base: {base_ml} ml, Factor: {crisp_factor:.2f}).\n"
        f"Fuzzy explanation: {reason}\n"
        f"Sensors: Soil {sm}%, Temp {temp}°C, Humidity {hum}%.\n"
        f"Please log into the application at {app_url} once watered to record it under your name."
    )

    delivered = _send_smtp_mail(recipient_email, subject, html_body, text_body)
    print(f"[Email] Sent Watering Reminder to {recipient_name} ({recipient_email}) for {plant_name}: {suggested_ml} ml (Delivered: {delivered})")
    return {"delivered": delivered, "recipient": recipient_email}
