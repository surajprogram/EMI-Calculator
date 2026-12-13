# Credit Samadhaan – Personal Loan EMI Calculator

A lightweight, full-stack **Personal Loan EMI Calculator** built with **Python (FastAPI + Pydantic)** on the backend and **HTML5 / CSS3 / Vanilla JavaScript** on the frontend.

Designed to fit naturally as a free financial tool for **Credit Samadhaan**, this application helps borrowers estimate monthly EMIs, understand total interest costs, and plan repayments responsibly to maintain a healthy CIBIL score.

---

## Project Overview

All financial calculations happen strictly inside the Python FastAPI backend (`backend/services/emi_service.py`) so that Python serves as the single source of truth. The frontend collects loan inputs, keeps sliders and number fields synchronised, validates inputs, sends JSON requests over REST, formats monetary outputs using Indian number formatting (`en-IN`), and prevents out-of-order responses from overwriting newer calculations.

---

## Key Features

- **Real-time EMI Calculation**: Updates automatically via FastAPI REST API calls as inputs or sliders change.
- **Synchronised Controls**: Number inputs and range sliders stay in sync for Loan Amount (`₹`), Annual Interest Rate (`%`), and Loan Tenure.
- **Months & Years Toggle**: Seamless switching between `Years` and `Months` with automatic tenure conversion.
- **Zero-Interest Support**: Handles `0%` interest loans cleanly without division-by-zero errors.
- **Indian Currency Formatting**: Displays amounts in standard Indian numbering format (e.g., `₹5,00,000`).
- **Principal vs. Interest Visual Breakdown**: Lightweight horizontal stacked bar comparing principal and interest share.
- **Robust Validation & Error Handling**:
  - Pydantic schema validation on the backend (`HTTP 422` on invalid values).
  - Client-side inline validation for empty, negative, non-integer tenure, or out-of-range inputs.
  - Loading indicator during API requests and clear error banner with retry option when the backend is unavailable.
  - Request cancellation (`AbortController`) and request ID tracking to discard stale responses.
- **Reset Button**: Restores default loan parameters (`₹5,00,000`, `10%`, `5 years`) and recalculates immediately.
- **Responsive Design**: Clean fintech layout across desktop, tablet, and mobile screens.

---

## Technologies Used

- **Backend**: Python 3.12, FastAPI, Pydantic v2, Uvicorn
- **Frontend**: HTML5, CSS3, Vanilla JavaScript (`fetch` API, `Intl.NumberFormat('en-IN')`)
- **Communication**: REST API (JSON over HTTP with CORS)

---

## Folder Structure

```text
credit-samadhaan-emi-calculator/
│
├── backend/
│   ├── main.py                  # FastAPI app initialization, CORS, health check
│   ├── requirements.txt         # Python dependencies
│   │
│   ├── routes/
│   │   ├── __init__.py
│   │   └── emi.py               # POST /api/calculate-emi route
│   │
│   ├── schemas/
│   │   ├── __init__.py
│   │   └── emi_schema.py        # Pydantic request and response models
│   │
│   └── services/
│       ├── __init__.py
│       └── emi_service.py       # Pure reducing-balance EMI calculation logic
│
├── frontend/
│   ├── index.html               # Semantic page structure
│   │
│   ├── css/
│   │   └── styles.css           # Clean fintech styling and responsive rules
│   │
│   ├── js/
│   │   └── script.js            # UI sync, validation, API calls, INR formatting
│   │
│   └── assets/
│       └── images/
│           └── favicon.svg      # Brand favicon
│
├── README.md
└── .gitignore
```

---

## Application Architecture & Execution Flow

1. The user opens `frontend/index.html` via a local static server.
2. On initial load (and whenever inputs, sliders, or tenure units change), `frontend/js/script.js` validates inputs and sends a debounced `POST` request to `http://127.0.0.1:8000/api/calculate-emi`.
3. `FastAPI` validates the JSON payload against `EMICalculationRequest` (`backend/schemas/emi_schema.py`).
4. The route handler in `backend/routes/emi.py` calls `calculate_emi()` in `backend/services/emi_service.py`.
5. Python converts years to months when needed, applies the reducing-balance EMI formula (or zero-interest formula), and returns rounded totals.
6. The frontend verifies the response matches the latest request ID, formats monetary values in `₹` (`en-IN`), and updates the Repayment Summary and breakdown bar.

---

## EMI Calculation Formula

For loans with `annual_interest_rate > 0`:

```text
R = Annual Interest Rate / 12 / 100
EMI = P × R × (1 + R)^N / ((1 + R)^N - 1)
```

Where:
- `P` = Principal loan amount (`₹`)
- `R` = Monthly interest rate
- `N` = Total number of monthly instalments (`tenure` in months, or `tenure * 12` when unit is `years`)

For zero-interest loans (`annual_interest_rate == 0`):

```text
EMI = P / N
Total Interest = 0.00
Total Payment = P
```

Totals:

```text
Total Payment = EMI × N
Total Interest = Total Payment - P
```

All monetary outputs are rounded to two decimal places in Python.

---

## API Endpoint Documentation

### 1. `GET /api/health`

Confirms that the FastAPI backend is running.

**Response (`200 OK`)**

```json
{
  "status": "ok",
  "service": "Credit Samadhaan Personal Loan EMI Calculator API"
}
```

### 2. `POST /api/calculate-emi`

Validates loan inputs and computes monthly EMI, principal, total interest, total payment, and total tenure in months.

**Sample Request**

```json
{
  "loan_amount": 500000,
  "annual_interest_rate": 10,
  "tenure": 5,
  "tenure_unit": "years"
}
```

**Sample Response (`200 OK`)**

```json
{
  "monthly_emi": 10623.52,
  "principal_amount": 500000.0,
  "total_interest": 137411.34,
  "total_payment": 637411.34,
  "tenure_months": 60
}
```

**Validation Constraints**
- `loan_amount`: `> 0` and `<= 1,000,000,000` (₹100 Crore)
- `annual_interest_rate`: `>= 0` and `<= 100`
- `tenure`: integer `> 0`, with converted total tenure `<= 600` months (50 years)
- `tenure_unit`: `"months"` or `"years"` (case-insensitive)

Invalid requests return `HTTP 422 Unprocessable Entity` with structured Pydantic error details.

---

## Running the Application Locally (Windows)

### 1. Start the FastAPI Backend

```powershell
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```

- **Backend Base URL**: `http://127.0.0.1:8000`
- **Swagger UI Documentation**: `http://127.0.0.1:8000/docs`

### 2. Start the Frontend

Serve the `frontend` folder using **VS Code Live Server** (e.g., `http://127.0.0.1:5500`) or Python's built-in HTTP server in a new terminal:

```powershell
cd frontend
python -m http.server 5500
```

Then open `http://127.0.0.1:5500` in your browser.

---

## Testing & Verification

### Reference Calculation Test Cases

| Loan Amount | Interest Rate | Tenure | Monthly EMI | Total Interest | Total Payment |
| --- | ---: | ---: | ---: | ---: | ---: |
| ₹5,00,000 | 10% | 5 years (60 months) | ₹10,623.52 | ₹1,37,411.34 | ₹6,37,411.34 |
| ₹10,00,000 | 8.5% | 10 years (120 months) | ₹12,398.57 | ₹4,87,828.27 | ₹14,87,828.27 |
| ₹2,00,000 | 0% | 2 years (24 months) | ₹8,333.33 | ₹0 | ₹2,00,000 |
| ₹5,00,000 | 12% | 36 months | ₹16,607.15 | ₹97,857.58 | ₹5,97,857.58 |

### Edge & Validation Cases Verified

- Empty payload / missing fields (`HTTP 422` + frontend inline prompt)
- Negative loan amount (`HTTP 422` + inline error)
- Negative interest rate (`HTTP 422` + inline error)
- Zero or negative tenure / invalid tenure unit (`HTTP 422` + inline error)
- Extremely large values (`1e15` loan amount, `999999` years tenure -> `HTTP 422`)
- Zero-interest loan calculation (`0%` interest -> `Total Interest = 0`)
- Switching between `Years` and `Months`
- Reset button functionality
- Backend unavailable state (clear error banner with Retry action)
