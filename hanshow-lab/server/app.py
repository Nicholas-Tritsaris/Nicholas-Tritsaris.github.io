"""Local diagnostic scaffold; not a Handy Link-compatible server.

The demo auth endpoint is intentionally a mock. Do not use real credentials.
"""
from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI(
    title="Hanshow Nebular Lab (diagnostic scaffold)",
    version="0.1.0",
    description="Local connectivity test only; not an official Hanshow API.",
)

class DemoLogin(BaseModel):
    username: str
    password: str

@app.get("/")
def root():
    return {
        "service": "Hanshow Nebular Lab",
        "status": "running",
        "compatibility": "not_verified",
        "note": "This is a diagnostic scaffold, not a Handy Link server.",
    }

@app.get("/health")
def health():
    return {"ok": True, "service": "nebular-lab", "compatibility": "not_verified"}

@app.post("/demo/login")
def demo_login(payload: DemoLogin):
    """A deliberately non-authenticating example endpoint.

    It never validates credentials and must not be mistaken for Handy Link login.
    """
    return {
        "demo": True,
        "accepted": False,
        "message": "Mock endpoint only. Obtain the official Handy Link API contract.",
    }
