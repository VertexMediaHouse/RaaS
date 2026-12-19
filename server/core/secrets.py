"""Encrypt integration secrets (core_connection.secret_enc). Key: RAAS_ENCRYPTION_KEY (Fernet, urlsafe base64 of 32 bytes).
Generate one with: python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"."""

import base64
import hashlib
import json

from cryptography.fernet import Fernet
from django.conf import settings


def _fernet():
    key = settings.RAAS_ENCRYPTION_KEY
    if not key:
        if not settings.DEBUG:
            raise RuntimeError("RAAS_ENCRYPTION_KEY is required when DEBUG is off")
        key = base64.urlsafe_b64encode(hashlib.sha256(b"raas-dev-only").digest())
    return Fernet(key)


def seal(data: dict) -> bytes:
    return _fernet().encrypt(json.dumps(data).encode())


def unseal(token) -> dict:
    return json.loads(_fernet().decrypt(bytes(token)))
