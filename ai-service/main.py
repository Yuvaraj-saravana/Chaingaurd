"""
CHAINGUARD AI Anomaly Detection Service
FastAPI entry point for examination access log analysis using Isolation Forest
"""
from datetime import datetime, timezone
from typing import List, Optional
import os
import pickle

import numpy as np
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sklearn.ensemble import IsolationForest

MODEL_DIR = os.path.join(os.path.dirname(__file__), "models")
MODEL_PATH = os.path.join(MODEL_DIR, "isolation_forest.pkl")

ROLE_MAP = {
    "SETTER": 1,
    "REVIEWER": 2,
    "CONTROLLER": 3,
    "INVIGILATOR": 4,
    "ADMIN": 5,
    "SYSTEM_AUDITOR": 6,
    "AUDITOR": 6,
}

DENIAL_RESULTS = {
    "DENIED_PREMATURE",
    "DENIED_ROLE",
    "DENIED_FROZEN",
    "DENIED_INTEGRITY_FAIL",
    "DENIED_EXPIRED",
    "DENIED_CLOSED",
    "SECURITY_ALERT",
    "TAMPER_DETECTED",
}


def build_or_load_model() -> IsolationForest:
    """Load persisted Isolation Forest model or train a baseline model."""
    if os.path.exists(MODEL_PATH):
        with open(MODEL_PATH, "rb") as f:
            return pickle.load(f)

    # Synthetic baseline of normal academic examination operations:
    # Features: [role_code, hour_utc, is_denied_or_alert, user_event_count, is_off_hours]
    rng = np.random.default_rng(42)
    normal_roles = rng.integers(1, 6, size=300)
    normal_hours = rng.integers(8, 19, size=300)
    normal_denied = np.zeros(300)
    normal_counts = rng.integers(1, 4, size=300)
    normal_off_hours = np.zeros(300)

    X_train = np.column_stack(
        [normal_roles, normal_hours, normal_denied, normal_counts, normal_off_hours]
    )

    model = IsolationForest(
        n_estimators=100,
        contamination=0.05,
        random_state=42,
    )
    model.fit(X_train)

    os.makedirs(MODEL_DIR, exist_ok=True)
    with open(MODEL_PATH, "wb") as f:
        pickle.dump(model, f)

    return model


isolation_model = build_or_load_model()

app = FastAPI(
    title="CHAINGUARD AI Anomaly Engine",
    description="Explainable anomaly detection microservice for examination access logs using Isolation Forest",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class AccessEvent(BaseModel):
    log_id: Optional[str] = None
    user_id: str = "UNKNOWN"
    paper_id: str = "SYSTEM"
    role: str = "INVIGILATOR"
    action: str = "ATTEMPT"
    result: Optional[str] = "GRANTED"
    timestamp: Optional[str] = None
    ip_address: Optional[str] = "127.0.0.1"
    time_gated_status: Optional[str] = None


class BatchDetectionRequest(BaseModel):
    events: Optional[List[AccessEvent]] = None
    # Single-event compatibility fields
    log_id: Optional[str] = None
    user_id: Optional[str] = None
    paper_id: Optional[str] = None
    role: Optional[str] = None
    action: Optional[str] = None
    result: Optional[str] = None
    timestamp: Optional[str] = None
    ip_address: Optional[str] = None
    time_gated_status: Optional[str] = None


def parse_hour(ts: Optional[str]) -> int:
    if not ts:
        return datetime.now(timezone.utc).hour
    try:
        cleaned = ts.replace("Z", "+00:00")
        return datetime.fromisoformat(cleaned).hour
    except ValueError:
        return datetime.now(timezone.utc).hour


@app.get("/")
def read_root():
    return {
        "service": "CHAINGUARD AI Anomaly Engine",
        "status": "ONLINE",
        "version": "1.0.0",
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health")
def health_check():
    return {
        "status": "HEALTHY",
        "service": "ai-service",
        "timestamp": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "model_loaded": os.path.exists(MODEL_PATH),
        "engine": "Isolation Forest (scikit-learn)",
    }


@app.post("/detect-anomaly")
def detect_anomaly(payload: BatchDetectionRequest):
    events: List[AccessEvent] = []
    if payload.events is not None:
        events = payload.events
    elif payload.user_id or payload.paper_id or payload.action:
        events = [
            AccessEvent(
                log_id=payload.log_id,
                user_id=payload.user_id or "UNKNOWN",
                paper_id=payload.paper_id or "SYSTEM",
                role=payload.role or "AUDITOR",
                action=payload.action or "ATTEMPT",
                result=payload.result or payload.time_gated_status or "GRANTED",
                timestamp=payload.timestamp,
                ip_address=payload.ip_address or "127.0.0.1",
                time_gated_status=payload.time_gated_status,
            )
        ]

    if not events:
        return {
            "status": "OK",
            "engine": "Isolation Forest (scikit-learn)",
            "scanned": 0,
            "anomalies": [],
        }

    # Count frequency per user in batch
    user_counts = {}
    for ev in events:
        user_counts[ev.user_id] = user_counts.get(ev.user_id, 0) + 1

    feature_rows = []
    for ev in events:
        role_code = ROLE_MAP.get(ev.role.upper(), 4)
        hour = parse_hour(ev.timestamp)
        status_val = (ev.result or ev.time_gated_status or "GRANTED").upper()
        is_denied = 1 if (status_val in DENIAL_RESULTS or "TAMPER" in ev.action.upper()) else 0
        freq = user_counts.get(ev.user_id, 1)
        is_off_hours = 1 if (hour < 6 or hour > 21) else 0
        feature_rows.append([role_code, hour, is_denied, freq, is_off_hours])

    X = np.array(feature_rows, dtype=float)
    predictions = isolation_model.predict(X)  # -1 = anomaly, 1 = normal
    scores = isolation_model.decision_function(X)  # lower = more anomalous

    anomalies = []
    for idx, ev in enumerate(events):
        pred = int(predictions[idx])
        raw_score = float(scores[idx])
        normalized_score = round(max(0.0, min(1.0, 0.5 - raw_score)), 4)
        status_val = (ev.result or ev.time_gated_status or "GRANTED").upper()

        reasons = []
        if status_val in DENIAL_RESULTS:
            reasons.append(f"Blocked access pattern ({status_val})")
        if user_counts.get(ev.user_id, 1) >= 5:
            reasons.append(f"High-frequency burst ({user_counts[ev.user_id]} events)")
        if feature_rows[idx][4] == 1:
            reasons.append("Off-hours activity window")
        if pred == -1 and not reasons:
            reasons.append("Statistical outlier detected by Isolation Forest")

        if pred == -1 or status_val in {"DENIED_PREMATURE", "DENIED_INTEGRITY_FAIL", "TAMPER_DETECTED"}:
            severity = "CRITICAL" if "INTEGRITY" in status_val or "TAMPER" in status_val else (
                "HIGH" if normalized_score >= 0.55 or status_val == "DENIED_PREMATURE" else "MEDIUM"
            )
            anomalies.append(
                {
                    "log_id": ev.log_id,
                    "user_id": ev.user_id,
                    "paper_id": ev.paper_id,
                    "role": ev.role,
                    "action": ev.action,
                    "anomaly_score": normalized_score,
                    "severity": severity,
                    "reason": "; ".join(reasons),
                }
            )

    return {
        "status": "OK",
        "engine": "Isolation Forest (scikit-learn)",
        "scanned": len(events),
        "anomalies": anomalies,
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=5001, reload=True)
