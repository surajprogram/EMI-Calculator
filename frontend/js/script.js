/**
 * Credit Samadhaan – Personal Loan EMI Calculator Frontend
 *
 * Responsibilities:
 * - Synchronise number inputs, range sliders, and tenure unit toggle
 * - Validate inputs client-side before calling the FastAPI backend
 * - Send POST requests to FastAPI and render formatted INR results
 * - Prevent stale out-of-order responses from overwriting newer calculations
 *
 * Note: Zero financial calculations are performed in JavaScript.
 * Python FastAPI is the single source of truth for all EMI calculations.
 */

const API_URL = "http://127.0.0.1:8000/api/calculate-emi";

const DEFAULTS = {
  loanAmount: 500000,
  interestRate: 10,
  tenure: 5,
  tenureUnit: "years",
};

const LIMITS = {
  loanAmountMin: 1,
  loanAmountMax: 1000000000, // ₹100 Crore
  interestRateMin: 0,
  interestRateMax: 100,
  tenureMaxMonths: 600,
  tenureMaxYears: 50,
  sliderTenureMaxYears: 30,
  sliderTenureMaxMonths: 360,
};

// DOM Elements
const loanAmountInput = document.getElementById("loanAmountInput");
const loanAmountSlider = document.getElementById("loanAmountSlider");
const loanAmountError = document.getElementById("loanAmountError");

const interestRateInput = document.getElementById("interestRateInput");
const interestRateSlider = document.getElementById("interestRateSlider");
const interestRateError = document.getElementById("interestRateError");

const tenureInput = document.getElementById("tenureInput");
const tenureSlider = document.getElementById("tenureSlider");
const tenureMinLabel = document.getElementById("tenureMinLabel");
const tenureMaxLabel = document.getElementById("tenureMaxLabel");
const tenureError = document.getElementById("tenureError");

const unitYearsBtn = document.getElementById("unitYearsBtn");
const unitMonthsBtn = document.getElementById("unitMonthsBtn");
const resetButton = document.getElementById("resetButton");
const retryButton = document.getElementById("retryButton");

const summaryCard = document.getElementById("summaryCard");
const loadingIndicator = document.getElementById("loadingIndicator");
const tenureBadge = document.getElementById("tenureBadge");
const apiErrorBanner = document.getElementById("apiErrorBanner");
const apiErrorMessage = document.getElementById("apiErrorMessage");

const monthlyEmiValue = document.getElementById("monthlyEmiValue");
const tenureSummaryText = document.getElementById("tenureSummaryText");
const principalValue = document.getElementById("principalValue");
const totalInterestValue = document.getElementById("totalInterestValue");
const totalPaymentValue = document.getElementById("totalPaymentValue");

const principalBar = document.getElementById("principalBar");
const interestBar = document.getElementById("interestBar");
const principalPct = document.getElementById("principalPct");
const interestPct = document.getElementById("interestPct");

// Application State
let currentUnit = DEFAULTS.tenureUnit;
let debounceTimer = null;
let latestRequestId = 0;
let activeController = null;

/**
 * Format numeric rupee amount using Indian numbering system (e.g., ₹5,00,000).
 */
function formatINR(amount) {
  const numericValue = Number(amount);
  if (!Number.isFinite(numericValue)) {
    return "—";
  }

  const hasFraction = Math.abs(numericValue - Math.round(numericValue)) > 0.001;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(numericValue);
}

/**
 * Update a range slider's filled track visual and clamp its value safely.
 */
function syncSliderToValue(slider, rawValue) {
  const min = Number(slider.min);
  const max = Number(slider.max);
  const numeric = Number(rawValue);

  if (Number.isFinite(numeric)) {
    const clamped = Math.min(Math.max(numeric, min), max);
    slider.value = String(clamped);
  }
  updateSliderFill(slider);
}

function updateSliderFill(slider) {
  const min = Number(slider.min);
  const max = Number(slider.max);
  const val = Number(slider.value);
  const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
  slider.style.background = `linear-gradient(to right, #1d4ed8 0%, #1d4ed8 ${pct}%, #e2e8f0 ${pct}%, #e2e8f0 100%)`;
}

function setFieldError(inputEl, errorEl, message) {
  if (message) {
    inputEl.classList.add("input-invalid");
    errorEl.textContent = message;
    errorEl.hidden = false;
  } else {
    inputEl.classList.remove("input-invalid");
    errorEl.textContent = "";
    errorEl.hidden = true;
  }
}

/**
 * Validate all user inputs before calling the backend API.
 * Returns parsed payload if valid, or null if any field has an error.
 */
function validateInputs() {
  let isValid = true;

  // 1. Loan Amount
  const loanRaw = loanAmountInput.value.trim();
  const loanVal = Number(loanRaw);
  if (loanRaw === "" || !Number.isFinite(loanVal)) {
    setFieldError(loanAmountInput, loanAmountError, "Please enter a valid loan amount.");
    isValid = false;
  } else if (loanVal < LIMITS.loanAmountMin) {
    setFieldError(loanAmountInput, loanAmountError, "Loan amount must be greater than ₹0.");
    isValid = false;
  } else if (loanVal > LIMITS.loanAmountMax) {
    setFieldError(loanAmountInput, loanAmountError, "Loan amount cannot exceed ₹100 Crore.");
    isValid = false;
  } else {
    setFieldError(loanAmountInput, loanAmountError, "");
  }

  // 2. Annual Interest Rate
  const rateRaw = interestRateInput.value.trim();
  const rateVal = Number(rateRaw);
  if (rateRaw === "" || !Number.isFinite(rateVal)) {
    setFieldError(interestRateInput, interestRateError, "Please enter a valid interest rate.");
    isValid = false;
  } else if (rateVal < LIMITS.interestRateMin) {
    setFieldError(interestRateInput, interestRateError, "Interest rate cannot be negative.");
    isValid = false;
  } else if (rateVal > LIMITS.interestRateMax) {
    setFieldError(interestRateInput, interestRateError, "Interest rate cannot exceed 100%.");
    isValid = false;
  } else {
    setFieldError(interestRateInput, interestRateError, "");
  }

  // 3. Loan Tenure
  const tenureRaw = tenureInput.value.trim();
  const tenureVal = Number(tenureRaw);
  const maxTenure = currentUnit === "years" ? LIMITS.tenureMaxYears : LIMITS.tenureMaxMonths;
  if (tenureRaw === "" || !Number.isFinite(tenureVal) || !Number.isInteger(tenureVal)) {
    setFieldError(tenureInput, tenureError, "Please enter a whole number for loan tenure.");
    isValid = false;
  } else if (tenureVal <= 0) {
    setFieldError(tenureInput, tenureError, "Loan tenure must be at least 1.");
    isValid = false;
  } else if (tenureVal > maxTenure) {
    setFieldError(
      tenureInput,
      tenureError,
      `Tenure cannot exceed ${maxTenure} ${currentUnit}.`
    );
    isValid = false;
  } else {
    setFieldError(tenureInput, tenureError, "");
  }

  if (!isValid) {
    return null;
  }

  return {
    loan_amount: loanVal,
    annual_interest_rate: rateVal,
    tenure: tenureVal,
    tenure_unit: currentUnit,
  };
}

function setLoadingState(isLoading) {
  summaryCard.classList.toggle("is-loading", isLoading);
  summaryCard.setAttribute("aria-busy", String(isLoading));
  loadingIndicator.hidden = !isLoading;
  tenureBadge.hidden = isLoading;
}

function showApiError(message) {
  apiErrorMessage.textContent = message;
  apiErrorBanner.hidden = false;
}

function hideApiError() {
  apiErrorBanner.hidden = true;
  apiErrorMessage.textContent = "";
}

/**
 * Render API calculation results into the Repayment Summary card.
 */
function renderResults(data) {
  monthlyEmiValue.textContent = formatINR(data.monthly_emi);
  principalValue.textContent = formatINR(data.principal_amount);
  totalInterestValue.textContent = formatINR(data.total_interest);
  totalPaymentValue.textContent = formatINR(data.total_payment);

  const monthsLabel = data.tenure_months === 1 ? "1 month" : `${data.tenure_months} months`;
  tenureBadge.textContent = monthsLabel;
  tenureSummaryText.textContent = monthsLabel;

  // Visual breakdown proportions from backend values
  const total = Number(data.total_payment);
  const principal = Number(data.principal_amount);
  const principalRatio = total > 0 ? Math.min(100, Math.max(0, (principal / total) * 100)) : 100;
  const interestRatio = 100 - principalRatio;

  principalBar.style.width = `${principalRatio.toFixed(1)}%`;
  interestBar.style.width = `${interestRatio.toFixed(1)}%`;
  principalPct.textContent = `${principalRatio.toFixed(1)}%`;
  interestPct.textContent = `${interestRatio.toFixed(1)}%`;
}

/**
 * Extract readable error message from FastAPI validation or HTTP errors.
 */
function extractBackendError(errorBody, statusCode) {
  if (errorBody && Array.isArray(errorBody.detail) && errorBody.detail.length > 0) {
    return errorBody.detail.map((item) => item.msg).join(" ");
  }
  if (errorBody && typeof errorBody.detail === "string") {
    return errorBody.detail;
  }
  return `Server returned an unexpected error (HTTP ${statusCode}).`;
}

/**
 * Send loan inputs to FastAPI backend with stale-response prevention.
 */
async function calculateEMI() {
  const payload = validateInputs();
  if (!payload) {
    return;
  }

  const requestId = ++latestRequestId;

  if (activeController) {
    activeController.abort();
  }
  activeController = new AbortController();

  hideApiError();
  setLoadingState(true);

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: activeController.signal,
    });

    // Discard response if a newer request has already been dispatched
    if (requestId !== latestRequestId) {
      return;
    }

    if (!response.ok) {
      let errorBody = null;
      try {
        errorBody = await response.json();
      } catch (_) {
        // Ignore JSON parse failure on non-JSON error responses
      }
      showApiError(extractBackendError(errorBody, response.status));
      return;
    }

    const result = await response.json();
    if (requestId !== latestRequestId) {
      return;
    }

    renderResults(result);
  } catch (err) {
    if (err.name === "AbortError") {
      return;
    }
    if (requestId !== latestRequestId) {
      return;
    }
    showApiError(
      "Unable to connect to the calculation server. Please make sure the FastAPI backend is running on http://127.0.0.1:8000."
    );
  } finally {
    if (requestId === latestRequestId) {
      setLoadingState(false);
    }
  }
}

function scheduleCalculation(delayMs = 180) {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    calculateEMI();
  }, delayMs);
}

/**
 * Switch between 'years' and 'months' and convert current tenure cleanly.
 */
function switchTenureUnit(newUnit) {
  if (newUnit === currentUnit) {
    return;
  }

  const currentTenure = Number(tenureInput.value);
  let convertedTenure = Number.isFinite(currentTenure) && currentTenure > 0 ? currentTenure : 1;

  if (newUnit === "months" && currentUnit === "years") {
    convertedTenure = Math.min(LIMITS.tenureMaxMonths, Math.round(convertedTenure * 12));
  } else if (newUnit === "years" && currentUnit === "months") {
    convertedTenure = Math.min(LIMITS.tenureMaxYears, Math.max(1, Math.round(convertedTenure / 12)));
  }

  currentUnit = newUnit;

  const isYears = currentUnit === "years";
  unitYearsBtn.classList.toggle("active", isYears);
  unitYearsBtn.setAttribute("aria-pressed", String(isYears));
  unitMonthsBtn.classList.toggle("active", !isYears);
  unitMonthsBtn.setAttribute("aria-pressed", String(!isYears));

  tenureInput.max = String(isYears ? LIMITS.tenureMaxYears : LIMITS.tenureMaxMonths);
  tenureSlider.min = "1";
  tenureSlider.max = String(isYears ? LIMITS.sliderTenureMaxYears : LIMITS.sliderTenureMaxMonths);
  tenureMinLabel.textContent = isYears ? "1 Yr" : "1 Mo";
  tenureMaxLabel.textContent = isYears ? "30 Yrs" : "360 Mos";

  tenureInput.value = String(convertedTenure);
  syncSliderToValue(tenureSlider, convertedTenure);

  clearTimeout(debounceTimer);
  calculateEMI();
}

/**
 * Reset all inputs and unit toggle back to default values.
 */
function resetCalculator() {
  clearTimeout(debounceTimer);

  currentUnit = DEFAULTS.tenureUnit;
  unitYearsBtn.classList.add("active");
  unitYearsBtn.setAttribute("aria-pressed", "true");
  unitMonthsBtn.classList.remove("active");
  unitMonthsBtn.setAttribute("aria-pressed", "false");

  tenureInput.max = String(LIMITS.tenureMaxYears);
  tenureSlider.min = "1";
  tenureSlider.max = String(LIMITS.sliderTenureMaxYears);
  tenureMinLabel.textContent = "1 Yr";
  tenureMaxLabel.textContent = "30 Yrs";

  loanAmountInput.value = String(DEFAULTS.loanAmount);
  interestRateInput.value = String(DEFAULTS.interestRate);
  tenureInput.value = String(DEFAULTS.tenure);

  syncSliderToValue(loanAmountSlider, DEFAULTS.loanAmount);
  syncSliderToValue(interestRateSlider, DEFAULTS.interestRate);
  syncSliderToValue(tenureSlider, DEFAULTS.tenure);

  setFieldError(loanAmountInput, loanAmountError, "");
  setFieldError(interestRateInput, interestRateError, "");
  setFieldError(tenureInput, tenureError, "");
  hideApiError();

  calculateEMI();
}

// ==========================================================================
// Event Listeners
// ==========================================================================

loanAmountInput.addEventListener("input", () => {
  syncSliderToValue(loanAmountSlider, loanAmountInput.value);
  scheduleCalculation(220);
});

loanAmountSlider.addEventListener("input", () => {
  loanAmountInput.value = loanAmountSlider.value;
  updateSliderFill(loanAmountSlider);
  scheduleCalculation(120);
});

interestRateInput.addEventListener("input", () => {
  syncSliderToValue(interestRateSlider, interestRateInput.value);
  scheduleCalculation(220);
});

interestRateSlider.addEventListener("input", () => {
  interestRateInput.value = interestRateSlider.value;
  updateSliderFill(interestRateSlider);
  scheduleCalculation(120);
});

tenureInput.addEventListener("input", () => {
  syncSliderToValue(tenureSlider, tenureInput.value);
  scheduleCalculation(220);
});

tenureSlider.addEventListener("input", () => {
  tenureInput.value = tenureSlider.value;
  updateSliderFill(tenureSlider);
  scheduleCalculation(120);
});

unitYearsBtn.addEventListener("click", () => switchTenureUnit("years"));
unitMonthsBtn.addEventListener("click", () => switchTenureUnit("months"));
resetButton.addEventListener("click", resetCalculator);
retryButton.addEventListener("click", () => calculateEMI());

// Prevent accidental form submission reload
document.getElementById("emiForm").addEventListener("submit", (event) => {
  event.preventDefault();
  calculateEMI();
});

// Initial setup on page load
document.addEventListener("DOMContentLoaded", () => {
  syncSliderToValue(loanAmountSlider, loanAmountInput.value);
  syncSliderToValue(interestRateSlider, interestRateInput.value);
  syncSliderToValue(tenureSlider, tenureInput.value);
  calculateEMI();
});
