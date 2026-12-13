"""Financial calculation service for Personal Loan EMI."""

from schemas.emi_schema import EMICalculationResponse


def calculate_emi(
    loan_amount: float,
    annual_interest_rate: float,
    tenure: int,
    tenure_unit: str,
) -> EMICalculationResponse:
    """Compute reducing-balance monthly EMI and repayment totals.

    Formula (when annual_interest_rate > 0):
        R = annual_interest_rate / 12 / 100
        EMI = P * R * (1 + R)^N / ((1 + R)^N - 1)

    Zero-interest loans (annual_interest_rate == 0):
        EMI = P / N
    """
    if loan_amount <= 0:
        raise ValueError("Loan amount must be greater than zero.")
    if annual_interest_rate < 0:
        raise ValueError("Annual interest rate cannot be negative.")
    if tenure <= 0:
        raise ValueError("Loan tenure must be greater than zero.")

    unit = tenure_unit.strip().lower()
    if unit == "years":
        tenure_months = tenure * 12
    elif unit == "months":
        tenure_months = tenure
    else:
        raise ValueError("tenure_unit must be either 'months' or 'years'.")

    principal = round(loan_amount, 2)

    if annual_interest_rate == 0:
        raw_emi = loan_amount / tenure_months
        monthly_emi = round(raw_emi, 2)
        total_payment = principal
        total_interest = 0.0
    else:
        monthly_rate = annual_interest_rate / 12 / 100
        compound_factor = (1 + monthly_rate) ** tenure_months
        raw_emi = (
            loan_amount
            * monthly_rate
            * compound_factor
            / (compound_factor - 1)
        )
        monthly_emi = round(raw_emi, 2)
        total_payment = round(raw_emi * tenure_months, 2)
        total_interest = round(total_payment - principal, 2)

    return EMICalculationResponse(
        monthly_emi=monthly_emi,
        principal_amount=principal,
        total_interest=total_interest,
        total_payment=total_payment,
        tenure_months=tenure_months,
    )
