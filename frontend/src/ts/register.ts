import { setCookie } from "../main";

type Theme = "light" | "dark";
type PasswordStrength = "weak" | "medium" | "strong" | "";

const API_URL = import.meta.env.VITE_API_URL;
const THEME_KEY = "stagepass-theme";

/* ---------- Theme toggle ---------- */
function getStoredTheme(): Theme | null {
  const value = localStorage.getItem(THEME_KEY);
  return value === "light" || value === "dark" ? value : null;
}

function getPreferredTheme(): Theme {
  const stored = getStoredTheme();
  if (stored) return stored;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyTheme(theme: Theme): void {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem(THEME_KEY, theme);
}

function initThemeToggle(): void {
  const toggleBtn = document.getElementById("themeToggle");
  let currentTheme = getPreferredTheme();
  applyTheme(currentTheme);

  toggleBtn?.addEventListener("click", () => {
    currentTheme = currentTheme === "dark" ? "light" : "dark";
    applyTheme(currentTheme);
  });
}

/* ---------- Password visibility toggle ---------- */
function initPasswordToggle(): void {
  const toggleBtn = document.getElementById("passwordToggle");
  const passwordInput = document.getElementById("password") as HTMLInputElement | null;

  toggleBtn?.addEventListener("click", () => {
    if (!passwordInput) return;
    const isHidden = passwordInput.type === "password";
    passwordInput.type = isHidden ? "text" : "password";
    toggleBtn.classList.toggle("is-visible", isHidden);
    toggleBtn.setAttribute(
      "aria-label",
      isHidden ? "Hide password" : "Show password"
    );
  });
}

/* ---------- Password strength ---------- */
function getPasswordStrength(password: string): PasswordStrength {
  if (!password) return "";

  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (score <= 1) return "weak";
  if (score <= 3) return "medium";
  return "strong";
}

function initPasswordStrengthMeter(): void {
  const passwordInput = document.getElementById("password") as HTMLInputElement | null;
  const meter = document.getElementById("strengthMeter");

  passwordInput?.addEventListener("input", () => {
    if (!meter) return;
    const strength = getPasswordStrength(passwordInput.value);
    meter.classList.remove("is-weak", "is-medium", "is-strong");
    if (strength) meter.classList.add(`is-${strength}`);
  });
}

/* ---------- Validation ---------- */
function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isValidPhone(value: string): boolean {
  const digitsOnly = value.replace(/[^\d]/g, "");
  return digitsOnly.length >= 9;
}

function setFieldError(inputId: string, errorId: string, message: string): void {
  const input = document.getElementById(inputId);
  const errorEl = document.getElementById(errorId);
  input?.classList.add("is-invalid");
  if (errorEl) errorEl.textContent = message;
}

function clearFieldError(inputId: string, errorId: string): void {
  const input = document.getElementById(inputId);
  const errorEl = document.getElementById(errorId);
  input?.classList.remove("is-invalid");
  if (errorEl) errorEl.textContent = "";
}

function initRegisterForm(): void {
  const form = document.getElementById("registerForm") as HTMLFormElement | null;
  const registerBtn = document.getElementById("registerBtn") as HTMLButtonElement | null;
  const btnLabel = registerBtn?.querySelector<HTMLSpanElement>(".btn-label");

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();

    const fullNameInput = document.getElementById("fullName") as HTMLInputElement;
    const emailInput = document.getElementById("email") as HTMLInputElement;
    const phoneInput = document.getElementById("phone") as HTMLInputElement;
    const passwordInput = document.getElementById("password") as HTMLInputElement;
    const termsInput = document.getElementById("terms") as HTMLInputElement;
    const termsLabel = termsInput.closest(".checkbox");

    const fullName = fullNameInput.value.trim();
    const email = emailInput.value.trim();
    const phone = phoneInput.value.trim();
    const password = passwordInput.value;

    let isValid = true;

    if (!fullName) {
      setFieldError("fullName", "fullNameError", "Full name is required");
      isValid = false;
    } else if (fullName.length < 2) {
      setFieldError("fullName", "fullNameError", "Enter your full name");
      isValid = false;
    } else {
      clearFieldError("fullName", "fullNameError");
    }

    if (!email) {
      setFieldError("email", "emailError", "Email is required");
      isValid = false;
    } else if (!isValidEmail(email)) {
      setFieldError("email", "emailError", "Enter a valid email address");
      isValid = false;
    } else {
      clearFieldError("email", "emailError");
    }

    if (!phone) {
      setFieldError("phone", "phoneError", "Phone number is required");
      isValid = false;
    } else if (!isValidPhone(phone)) {
      setFieldError("phone", "phoneError", "Enter a valid phone number");
      isValid = false;
    } else {
      clearFieldError("phone", "phoneError");
    }

    if (!password) {
      setFieldError("password", "passwordError", "Password is required");
      isValid = false;
    } else if (password.length < 8) {
      setFieldError("password", "passwordError", "Password must be at least 8 characters");
      isValid = false;
    } else {
      clearFieldError("password", "passwordError");
    }

    if (!termsInput.checked) {
      termsLabel?.classList.add("is-invalid");
      const termsError = document.getElementById("termsError");
      if (termsError) termsError.textContent = "You must accept the terms to continue";
      isValid = false;
    } else {
      termsLabel?.classList.remove("is-invalid");
      const termsError = document.getElementById("termsError");
      if (termsError) termsError.textContent = "";
    }

    if (!isValid || !registerBtn) return;

    registerBtn.disabled = true;
    if (btnLabel) btnLabel.textContent = "Creating account...";

    const response = await fetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: fullName,
        phone: phone,
        email: email,
        password: password,
      }),
    })

    if (!response.ok) {
      if (btnLabel) btnLabel.textContent = "Create Account";
      registerBtn.disabled = false;
      setFieldError("fullName", "fullNameError", "");
      setFieldError("phone", "phoneError", "");
      setFieldError("email", "emailError", "");
      setFieldError("password", "passwordError", "");
      return
    }

    const data = await response.json()

    setCookie("accessToken", data.accessToken)
    setCookie("refreshToken", data.refreshToken)
    setCookie("userId", data.userId)

    // TODO: replace with real registration request
    setTimeout(() => {
      console.log("Register attempt:", { fullName, email, phone, password });
      registerBtn.disabled = false;
      if (btnLabel) btnLabel.textContent = "Create Account";
      window.location.href = 'home'
    }, 1200);
  });

  // Clear errors as user types
  ["fullName", "email", "phone", "password"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", () => {
      clearFieldError(id, `${id}Error`);
    });
  });

  // Clear terms error on toggle
  document.getElementById("terms")?.addEventListener("change", (e) => {
    const checkbox = e.target as HTMLInputElement;
    const label = checkbox.closest(".checkbox");
    if (checkbox.checked) {
      label?.classList.remove("is-invalid");
      const termsError = document.getElementById("termsError");
      if (termsError) termsError.textContent = "";
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initThemeToggle();
  initPasswordToggle();
  initPasswordStrengthMeter();
  initRegisterForm();
});