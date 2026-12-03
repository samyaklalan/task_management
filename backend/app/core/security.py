"""Passwords, access tokens and random tokens (docs/api.md, section 2.1).

1. Passwords: hashed with Argon2id. Hashing is slow on purpose (~0.1 s), so it
   runs in a worker thread and doesn't block other requests.
2. Access tokens: JWT signed with HS256, valid for 15 minutes.
3. Refresh and password-reset tokens: random strings. Only their SHA-256 hash
   is saved in the database.
"""

import hashlib
import secrets
from dataclasses import dataclass
from datetime import UTC, datetime

import jwt
from anyio import CapacityLimiter, to_thread
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

from app.core.config import get_settings
from app.core.exceptions import NotAuthenticatedError

# ── 1. Passwords ──────────────────────────────────────────────────────────────

_hasher = PasswordHasher()  # Argon2id, 64 MiB memory per hash
_limiter = CapacityLimiter(4)  # at most 4 hashes at once, so memory stays bounded

# Checked when the email doesn't exist, so that answer takes as long as a wrong
# password and nobody can find out which emails have accounts (AUTH-2).
_DUMMY_HASH = _hasher.hash("dummy-password-for-unknown-emails")


def _check(password: str, password_hash: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except (VerificationError, InvalidHashError):
        return False


async def hash_password(password: str) -> str:
    return await to_thread.run_sync(_hasher.hash, password, limiter=_limiter)


async def verify_password(password: str, password_hash: str) -> bool:
    """True if the password matches. Never raises for a wrong or broken hash."""
    return await to_thread.run_sync(_check, password, password_hash, limiter=_limiter)


async def verify_dummy_password(password: str) -> None:
    """Do the same work as a real check, for an unknown email (always fails)."""
    await verify_password(password, _DUMMY_HASH)


def password_needs_rehash(password_hash: str) -> bool:
    """True if the hash was made with older settings; login then saves a new one."""
    return _hasher.check_needs_rehash(password_hash)


# ── 2. Access tokens (JWT) ────────────────────────────────────────────────────


@dataclass(frozen=True)
class TokenUser:
    """Who an access token belongs to."""

    user_id: int
    organization_id: int


def create_access_token(user_id: int, organization_id: int) -> str:
    settings = get_settings()
    now = datetime.now(UTC)
    payload = {
        "sub": str(user_id),  # the JWT standard requires a string here
        "org": organization_id,
        "type": "access",
        "iat": now,
        "exp": now + settings.access_token_ttl,
    }
    secret = settings.jwt_secret_key.get_secret_value()
    return jwt.encode(payload, secret, algorithm=settings.jwt_algorithm)  # always HS256


def decode_access_token(token: str) -> TokenUser:
    """Check the token and return its user. Any problem raises 401 not_authenticated."""
    settings = get_settings()
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret_key.get_secret_value(),
            # Only HS256 (config allows nothing else): a token can't pick "none".
            algorithms=[settings.jwt_algorithm],
            options={"require": ["sub", "org", "type", "iat", "exp"]},
        )
        if payload["type"] != "access":
            raise ValueError("not an access token")
        return TokenUser(user_id=int(payload["sub"]), organization_id=int(payload["org"]))
    except (jwt.InvalidTokenError, ValueError, TypeError) as exc:
        raise NotAuthenticatedError("Invalid or expired access token.") from exc


# ── 3. Refresh and password-reset tokens ──────────────────────────────────────


def hash_token(token: str) -> str:
    """SHA-256 as 64 hex characters. (Argon2 isn't needed: the token is random.)"""
    return hashlib.sha256(token.encode()).hexdigest()


def generate_token() -> tuple[str, str]:
    """Return ``(token, token_hash)``: send the token to the user, save the hash."""
    token = secrets.token_urlsafe(32)  # 43 characters
    return token, hash_token(token)
