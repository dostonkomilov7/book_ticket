import { setCookie } from "../main";

type Theme = "light" | "dark";

const THEME_KEY = "stagepass-theme";
const API_URL = import.meta.env.VITE_API_URL;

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

/* ---------- Validation ---------- */
function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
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

function initLoginForm(): void {
  const form = document.getElementById("loginForm") as HTMLFormElement | null;
  const loginBtn = document.getElementById("loginBtn") as HTMLButtonElement | null;
  const btnLabel = loginBtn?.querySelector<HTMLSpanElement>(".btn-label");

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();

    const emailInput = document.getElementById("email") as HTMLInputElement;
    const passwordInput = document.getElementById("password") as HTMLInputElement;

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    let isValid = true;

    if (!email) {
      setFieldError("email", "emailError", "Email is required");
      isValid = false;
    } else if (!isValidEmail(email)) {
      setFieldError("email", "emailError", "Enter a valid email address");
      isValid = false;
    } else {
      clearFieldError("email", "emailError");
    }

    if (!password) {
      setFieldError("password", "passwordError", "Password is required");
      isValid = false;
    } else if (password.length < 6) {
      setFieldError("password", "passwordError", "Password must be at least 6 characters");
      isValid = false;
    } else {
      clearFieldError("password", "passwordError");
    }

    if (!isValid || !loginBtn) return;

    loginBtn.disabled = true;
    if (btnLabel) btnLabel.textContent = "Logging in...";

    // TODO: replace with real auth request
    const response = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: email,
        password: password
      }),
    })

    if(!response.ok) {
      setFieldError("password", "passwordError", "User is not found");
      setFieldError("email", "emailError", "");
      if (btnLabel) btnLabel.textContent = "Log In";
      loginBtn.disabled = false;
      return
    }

    const data = await response.json()

    setCookie("accessToken", data.accessToken)
    setCookie("refreshToken", data.refreshToken)
    setCookie("userId", data.userId)

    setTimeout(() => {
      console.log("Login attempt:", { email, password });
      loginBtn.disabled = false;
      if (btnLabel) btnLabel.textContent = "Log In";
      window.location.href = 'home'
    }, 1200);
  });

  // Clear errors as user types
  ["email", "password"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", () => {
      clearFieldError(id, `${id}Error`);
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initThemeToggle();
  initPasswordToggle();
  initLoginForm();
});