"""
Email service for sending transactional emails via SMTP.
Falls back to console logging in DEBUG mode if SMTP credentials are not configured.
"""
import logging
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from app.config import settings

logger = logging.getLogger(__name__)


def _build_candidate_welcome_html(name: str, email: str, password: str) -> str:
    return f"""
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        body {{ font-family: 'Segoe UI', Arial, sans-serif; background: #f4f6fb; margin: 0; padding: 20px; }}
        .container {{ max-width: 600px; margin: 0 auto; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08); }}
        .header {{ background: linear-gradient(135deg, #1e3a5f 0%, #2563eb 100%); padding: 32px; text-align: center; }}
        .header h1 {{ color: white; margin: 0; font-size: 24px; letter-spacing: 1px; }}
        .header p {{ color: rgba(255,255,255,0.8); margin: 8px 0 0; }}
        .body {{ padding: 32px; }}
        .body h2 {{ color: #1e3a5f; margin-top: 0; }}
        .credentials {{ background: #f0f4ff; border-radius: 8px; padding: 20px; margin: 20px 0; border-left: 4px solid #2563eb; }}
        .credentials p {{ margin: 8px 0; color: #374151; }}
        .credentials strong {{ color: #1e3a5f; }}
        .footer {{ background: #f9fafb; padding: 20px; text-align: center; color: #6b7280; font-size: 13px; border-top: 1px solid #e5e7eb; }}
        .btn {{ display: inline-block; background: #2563eb; color: white; padding: 12px 28px; border-radius: 6px; text-decoration: none; font-weight: 600; margin-top: 16px; }}
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🎓 viro.exam</h1>
          <p>Your Online Examination Platform</p>
        </div>
        <div class="body">
          <h2>Welcome, {name}!</h2>
          <p>Your candidate account has been created successfully. You can now log in and access your assigned exams.</p>
          <div class="credentials">
            <p><strong>Email ID:</strong> {email}</p>
            <p><strong>Password:</strong> {password}</p>
          </div>
          <p>Please log in and change your password after your first sign-in for security.</p>
          <a href="{settings.FRONTEND_URL}/login-user" class="btn">Login to Portal →</a>
        </div>
        <div class="footer">
          <p>© 2024 viro.exam. All rights reserved.</p>
          <p>This is an automated message. Please do not reply directly to this email.</p>
        </div>
      </div>
    </body>
    </html>
    """


def _build_supervisor_welcome_html(name: str, email: str, password: str, org: str) -> str:
    return f"""
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        body {{ font-family: 'Segoe UI', Arial, sans-serif; background: #f4f6fb; margin: 0; padding: 20px; }}
        .container {{ max-width: 600px; margin: 0 auto; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08); }}
        .header {{ background: linear-gradient(135deg, #1e3a5f 0%, #2563eb 100%); padding: 32px; text-align: center; }}
        .header h1 {{ color: white; margin: 0; font-size: 24px; letter-spacing: 1px; }}
        .header p {{ color: rgba(255,255,255,0.8); margin: 8px 0 0; }}
        .body {{ padding: 32px; }}
        .body h2 {{ color: #1e3a5f; margin-top: 0; }}
        .credentials {{ background: #f0f4ff; border-radius: 8px; padding: 20px; margin: 20px 0; border-left: 4px solid #2563eb; }}
        .credentials p {{ margin: 8px 0; color: #374151; }}
        .credentials strong {{ color: #1e3a5f; }}
        .features {{ margin: 20px 0; }}
        .feature {{ display: flex; align-items: flex-start; margin: 10px 0; }}
        .feature-icon {{ color: #2563eb; font-size: 18px; margin-right: 12px; margin-top: 2px; }}
        .footer {{ background: #f9fafb; padding: 20px; text-align: center; color: #6b7280; font-size: 13px; border-top: 1px solid #e5e7eb; }}
        .btn {{ display: inline-block; background: #2563eb; color: white; padding: 12px 28px; border-radius: 6px; text-decoration: none; font-weight: 600; margin-top: 16px; }}
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🎓 viro.exam</h1>
          <p>Supervisor Account Created</p>
        </div>
        <div class="body">
          <h2>Welcome, {name}!</h2>
          <p>Your supervisor account for <strong>{org}</strong> has been created. You now have full access to the viro.exam dashboard.</p>
          <div class="credentials">
            <p><strong>Email ID:</strong> {email}</p>
            <p><strong>Password:</strong> {password}</p>
            <p><strong>Role:</strong> Supervisor</p>
          </div>
          <div class="features">
            <p><strong>With your account, you can:</strong></p>
            <div class="feature"><span class="feature-icon">📋</span><span>Create and manage exam question banks</span></div>
            <div class="feature"><span class="feature-icon">👥</span><span>Register and manage candidates</span></div>
            <div class="feature"><span class="feature-icon">📅</span><span>Schedule exam sessions</span></div>
            <div class="feature"><span class="feature-icon">📊</span><span>View detailed result reports</span></div>
          </div>
          <a href="{settings.FRONTEND_URL}/login-user" class="btn">Access Dashboard →</a>
        </div>
        <div class="footer">
          <p>© 2024 viro.exam. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
    """


def _build_otp_reset_html(name: str, otp: str) -> str:
    return f"""
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        body {{ font-family: 'Segoe UI', Arial, sans-serif; background: #f4f6fb; margin: 0; padding: 20px; }}
        .container {{ max-width: 600px; margin: 0 auto; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08); }}
        .header {{ background: linear-gradient(135deg, #1e3a5f 0%, #2563eb 100%); padding: 32px; text-align: center; }}
        .header h1 {{ color: white; margin: 0; font-size: 24px; letter-spacing: 1px; }}
        .body {{ padding: 32px; text-align: center; }}
        .body h2 {{ color: #1e3a5f; margin-top: 0; }}
        .otp-box {{ background: #f0f4ff; border-radius: 12px; padding: 24px; margin: 24px 0; border: 2px dashed #2563eb; }}
        .otp-code {{ font-size: 42px; font-weight: 800; letter-spacing: 12px; color: #2563eb; margin: 8px 0; }}
        .otp-expiry {{ color: #ef4444; font-size: 14px; margin-top: 8px; font-weight: 600; }}
        .footer {{ background: #f9fafb; padding: 20px; text-align: center; color: #6b7280; font-size: 13px; border-top: 1px solid #e5e7eb; }}
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🎓 viro.exam</h1>
        </div>
        <div class="body">
          <h2>Password Reset Request</h2>
          <p>Hello <strong>{name}</strong>, we received a request to reset your password. Use the OTP below:</p>
          <div class="otp-box">
            <p style="margin:0; color:#6b7280; font-size:14px;">Your One-Time Password (OTP)</p>
            <div class="otp-code">{otp}</div>
            <p class="otp-expiry">⏱ This OTP expires in 10 minutes</p>
          </div>
          <p style="color:#6b7280; font-size:14px;">If you did not request a password reset, please ignore this email. Your account remains secure.</p>
        </div>
        <div class="footer">
          <p>© 2024 viro.exam. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
    """


async def send_email(to_email: str, subject: str, html_content: str) -> bool:
    """
    Sends an HTML email via SMTP. Falls back to console log if SMTP is not configured.
    Returns True on success, False on failure.
    """
    if not settings.SMTP_USERNAME or not settings.SMTP_PASSWORD:
        # Dev mode: log to console
        logger.info(f"[EMAIL DEV MODE] To: {to_email} | Subject: {subject}")
        logger.info(f"[EMAIL DEV MODE] Content preview: {html_content[:200]}...")
        return True

    try:
        import aiosmtplib

        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = f"{settings.SMTP_FROM_NAME} <{settings.SMTP_FROM_EMAIL}>"
        msg["To"] = to_email
        msg.attach(MIMEText(html_content, "html", "utf-8"))

        await aiosmtplib.send(
            msg,
            hostname=settings.SMTP_HOST,
            port=settings.SMTP_PORT,
            username=settings.SMTP_USERNAME,
            password=settings.SMTP_PASSWORD,
            start_tls=True,
        )
        logger.info(f"Email sent successfully to {to_email}")
        return True
    except Exception as e:
        logger.error(f"Failed to send email to {to_email}: {e}")
        return False


async def send_candidate_welcome_email(name: str, email: str, password: str) -> bool:
    subject = f"Welcome to viro.exam — Your Account Credentials"
    html = _build_candidate_welcome_html(name, email, password)
    return await send_email(email, subject, html)


async def send_supervisor_welcome_email(name: str, email: str, password: str, org: str) -> bool:
    subject = f"Welcome to viro.exam — Supervisor Account Created"
    html = _build_supervisor_welcome_html(name, email, password, org)
    return await send_email(email, subject, html)


async def send_otp_reset_email(name: str, email: str, otp: str) -> bool:
    subject = "viro.exam — Password Reset OTP"
    html = _build_otp_reset_html(name, otp)
    return await send_email(email, subject, html)

