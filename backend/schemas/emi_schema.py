"""Pydantic request and response schemas for the Personal Loan EMI Calculator."""

from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

MAX_LOAN_AMOUNT = 1_000_000_000  # ₹100 Crore upper guard against overflow/abuse
MAX_INTEREST_RATE = 100.0        # 100% p.a. upper guard
MAX_TENURE_MONTHS = 600          # 50 years (600 months) upper guard


class EMICalculationRequest(BaseModel):
    """Input payload for calculating monthly EMI and repayment totals."""

    loan_amount: float = Field(
        ...,
        gt=0,
        le=MAX_LOAN_AMOUNT,
        allow_inf_nan=False,
        description="Principal loan amount in INR (₹). Must be greater than 0.",
        json_schema_extra={"example": 500000},
    )
    annual_interest_rate: float = Field(
        ...,
        ge=0,
        le=MAX_INTEREST_RATE,
        allow_inf_nan=False,
        description="Annual interest rate in percentage (0 to 100).",
        json_schema_extra={"example": 10},
    )
    tenure: int = Field(
        ...,
        gt=0,
        description="Loan tenure as a positive whole number in months or years.",
        json_schema_extra={"example": 5},
    )
    tenure_unit: Literal["months", "years"] = Field(
        default="years",
        description="Unit of loan tenure: 'months' or 'years'.",
        json_schema_extra={"example": "years"},
    )

    @field_validator("tenure_unit", mode="before")
    @classmethod
    def normalize_tenure_unit(cls, value: object) -> object:
        """Normalize string case and surrounding whitespace before Literal check."""
        if isinstance(value, str):
            return value.strip().lower()
        return value

    @model_validator(mode="after")
    def validate_total_tenure_months(self) -> "EMICalculationRequest":
        """Ensure converted tenure in months stays within realistic financial limits."""
        total_months = self.tenure * 12 if self.tenure_unit == "years" else self.tenure
        if total_months > MAX_TENURE_MONTHS:
            raise ValueError(
                f"Loan tenure cannot exceed {MAX_TENURE_MONTHS} months (50 years)."
            )
        return self


class EMICalculationResponse(BaseModel):
    """Calculated repayment summary returned by the EMI API."""

    monthly_emi: float = Field(..., description="Monthly Equated Monthly Instalment (₹).")
    principal_amount: float = Field(..., description="Total principal loan amount (₹).")
    total_interest: float = Field(..., description="Total interest payable over the tenure (₹).")
    total_payment: float = Field(..., description="Total amount payable (Principal + Interest) (₹).")
    tenure_months: int = Field(..., description="Total loan tenure converted into months.")
