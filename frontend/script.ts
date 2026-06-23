type Theme = "light" | "dark";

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

/* ---------- Mobile nav drawer ---------- */
function initMobileMenu(): void {
  const menuBtn = document.getElementById("menuToggle");
  const mobileNav = document.getElementById("mobileNav");

  menuBtn?.addEventListener("click", () => {
    mobileNav?.classList.toggle("is-open");
  });

  mobileNav?.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      mobileNav.classList.remove("is-open");
    });
  });
}

/* ---------- Smooth scroll for in-page anchors ---------- */
function initSmoothScroll(): void {
  document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      const targetId = link.getAttribute("href");
      if (!targetId || targetId === "#") return;
      const target = document.querySelector(targetId);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });
}

/* ---------- Hero search form ---------- */
function initSearchForm(): void {
  const form = document.querySelector<HTMLFormElement>(".search-bar");
  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const inputs = form.querySelectorAll<HTMLInputElement>("input");
    const query = inputs[0]?.value.trim();
    const location = inputs[1]?.value.trim();
    console.log("Searching events:", { query, location });
    // TODO: redirect to events.html with query params once routing exists
    window.location.href = "events.html";
  });
}

/* ---------- FAQ accordion ---------- */
function initFaqAccordion(): void {
  const items = document.querySelectorAll<HTMLElement>(".faq-item");

  items.forEach((item) => {
    const question = item.querySelector<HTMLButtonElement>(".faq-item__question");
    const answer = item.querySelector<HTMLElement>(".faq-item__answer");

    question?.addEventListener("click", () => {
      const isOpen = item.classList.contains("is-open");

      items.forEach((other) => {
        other.classList.remove("is-open");
        const otherAnswer = other.querySelector<HTMLElement>(".faq-item__answer");
        if (otherAnswer) otherAnswer.style.maxHeight = "0px";
      });

      if (!isOpen && answer) {
        item.classList.add("is-open");
        answer.style.maxHeight = `${answer.scrollHeight}px`;
      }
    });
  });
}

/* ---------- CTA email signup ---------- */
function initCtaForm(): void {
  const form = document.querySelector<HTMLElement>(".cta__form");
  const button = form?.querySelector<HTMLButtonElement>("button");
  const input = form?.querySelector<HTMLInputElement>("input");

  button?.addEventListener("click", () => {
    const email = input?.value.trim();
    if (!email) {
      input?.focus();
      return;
    }
    console.log("Notify me signup:", email);
    // TODO: wire up to real newsletter/alerts endpoint
    if (input) input.value = "";
    button.textContent = "Subscribed!";
    window.setTimeout(() => {
      button.textContent = "Notify Me";
    }, 2000);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initThemeToggle();
  initMobileMenu();
  initSmoothScroll();
  initSearchForm();
  initFaqAccordion();
  initCtaForm();
});