"""Composition root for the Nexova incidents FastAPI service."""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from services.api.app.incidents.router import router as incidents_router
from services.api.app.incidents.state import LatestAnalysisStore, latest_analysis

# Development-only browser origins. Add a real deployment origin only after it is
# agreed and configured for that environment; never use a wildcard here.
DEVELOPMENT_CORS_ORIGINS = (
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
)


def create_app(
    *,
    state: LatestAnalysisStore | None = None,
    cors_origins: tuple[str, ...] = DEVELOPMENT_CORS_ORIGINS,
) -> FastAPI:
    """Create an isolated API instance, optionally with injected state/origins."""

    app = FastAPI(
        title="Nexova Incident Analyzer API",
        version="1.0.0",
        description="Aggregate-only analysis of uploaded Nexova support-ticket CSV files.",
    )
    app.state.latest_analysis = state or LatestAnalysisStore()
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(cors_origins),
        allow_credentials=False,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )
    app.include_router(incidents_router)
    return app


app = create_app(state=latest_analysis)
