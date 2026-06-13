import re
from datetime import datetime, timedelta, timezone
from typing import Optional
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import HTTPException, status
from app.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto", bcrypt__rounds=10)


def hash_password(password: str) -> str:
    """Hash a plain-text password using bcrypt with salt factor 10."""
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Compare a plain-text password against its bcrypt hash."""
    return pwd_context.verify(plain_password, hashed_password)


def validate_password_strength(password: str) -> bool:
    """
    Validates that a password:
    - Is at least 6 characters long
    - Contains at least one letter
    - Contains at least one digit
    - Contains at least one special symbol from !@#$%^&*
    """
    if len(password) < 6:
        return False
    if not re.search(r"[a-zA-Z]", password):
        return False
    if not re.search(r"\d", password):
        return False
    if not re.search(r"[!@#$%^&*]", password):
        return False
    return True


def create_jwt_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Create a signed JWT token with a default expiry of JWT_EXPIRE_DAYS days."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(days=settings.JWT_EXPIRE_DAYS)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(
        to_encode,
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )
    return encoded_jwt


def decode_jwt_token(token: str) -> dict:
    """Decode and verify a JWT token. Raises HTTPException on failure."""
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
        )
        return payload
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )


def generate_otp() -> str:
    """Generate a cryptographically secure 6-digit OTP."""
    import secrets
    return str(secrets.randbelow(900000) + 100000)


def generate_random_password() -> str:
    """
    Generate a random secure password for bulk candidate uploads.
    Format: 4 letters + 1 symbol + 4 numbers, shuffled.
    """
    import random
    import string
    letters = random.choices(string.ascii_letters, k=4)
    symbol = random.choices("!@#$%^&*", k=1)
    digits = random.choices(string.digits, k=4)
    password_chars = letters + symbol + digits
    random.shuffle(password_chars)
    return "".join(password_chars)
