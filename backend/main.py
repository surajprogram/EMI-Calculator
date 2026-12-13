"""FastAPI application entry point for Credit Samadhaan Personal Loan EMI Calculator."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routes.emi import router as emi_router

app = FastAPI(
    title="Credit Samadhaan – Personal Loan EMI Calculator API",
    description=(
        "REST API for calculating reducing-balance Personal Loan EMIs, "
        "total interest payable, and total repayment amounts."
    ),
    version="1.0.0",
)

# Allow local frontend development servers (Live Server, Python http.server, etc.)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)

app.include_router(emi_router)


@app.get(
    "/api/health",
    tags=["Health"],
    summary="Health Check",
    description="Returns service health status to confirm the FastAPI backend is running.",
)
def health_check() -> dict[str, str]:
    """Confirm that the backend API is up and running."""
    return {
        "status": "ok",
        "service": "Credit Samadhaan Personal Loan EMI Calculator API",
    }
