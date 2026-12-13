"""API routes for EMI calculation."""

from fastapi import APIRouter, HTTPException, status

from schemas.emi_schema import EMICalculationRequest, EMICalculationResponse
from services.emi_service import calculate_emi

router = APIRouter(prefix="/api", tags=["EMI Calculator"])


@router.post(
    "/calculate-emi",
    response_model=EMICalculationResponse,
    status_code=status.HTTP_200_OK,
    summary="Calculate Personal Loan EMI",
    description="Validates loan inputs and computes monthly EMI, total interest, and total repayment.",
)
def calculate_personal_loan_emi(
    payload: EMICalculationRequest,
) -> EMICalculationResponse:
    """Calculate EMI using validated loan parameters."""
    try:
        return calculate_emi(
            loan_amount=payload.loan_amount,
            annual_interest_rate=payload.annual_interest_rate,
            tenure=payload.tenure,
            tenure_unit=payload.tenure_unit,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
