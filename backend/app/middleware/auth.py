from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.utils.security import decode_jwt_token

security = HTTPBearer()


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> dict:
    """
    FastAPI dependency that extracts and validates the JWT token from
    the Authorization: Bearer <token> header.
    Returns the decoded token payload (contains 'sub' = email, 'role' = userType).
    """
    token = credentials.credentials
    payload = decode_jwt_token(token)
    if not payload.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token: missing user identity",
        )
    return payload


def require_role(*roles: str):
    """
    FastAPI dependency factory that requires one of the given roles.
    Usage: Depends(require_role("Admin", "Supervisor"))
    """
    def role_checker(current_user: dict = Depends(get_current_user)) -> dict:
        user_role = current_user.get("role", "")
        if user_role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Required role(s): {', '.join(roles)}. Your role: {user_role}",
            )
        return current_user
    return role_checker


def get_current_admin(current_user: dict = Depends(get_current_user)) -> dict:
    """Dependency that requires Admin role."""
    if current_user.get("role") != "Admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin access required")
    return current_user


def get_current_supervisor(current_user: dict = Depends(get_current_user)) -> dict:
    """Dependency that requires Supervisor role."""
    if current_user.get("role") != "Supervisor":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Supervisor access required")
    return current_user


def get_current_candidate(current_user: dict = Depends(get_current_user)) -> dict:
    """Dependency that requires Candidate role."""
    if current_user.get("role") != "Candidate":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Candidate access required")
    return current_user
