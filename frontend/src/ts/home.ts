/* ============================================================
   Types — mirrors the Prisma schema
   ============================================================ */

interface Category {
  id: number;
  name: string;
}

interface EventItem {
  id: number;
  title: string;
  description: string;
  location: string;
  event_date: string; // stored as VarChar in the schema, parsed as needed
  ticket_price: number;
  available_tickets: number;
  poster: string | null;
  category_id: number;
  category: Category;
  created_at: string;
  updated_at: string;
}

type SortOption = "date-asc" | "price-asc" | "price-desc" | "availability";
type Theme = "light" | "dark";

/* ============================================================
   Constants
   ============================================================ */

const API_URL = import.meta.env.VITE_API_URL;
const THEME_KEY = "stagepass-theme";
const EVENTS_ENDPOINT = "/events";
const LOW_STOCK_THRESHOLD = 20;

/* ============================================================
   State
   ============================================================ */

let allEvents: EventItem[] = [];
let activeCategoryId: number | "all" = "all";
let searchQuery = "";
let activeSort: SortOption = "date-asc";

/* ============================================================
   Theme toggle
   ============================================================ */

function getStoredTheme(): Theme | null {
  const value = localStorage.getItem(THEME_KEY);
  return value === "light" || value === "dark" ? value : null;
}

function getPreferredTheme(): Theme {
  const stored = getStoredTheme();
  if (stored) return stored;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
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

/* ============================================================
   Data fetching
   ============================================================ */

async function fetchEvents(): Promise<EventItem[]> {
  const response = await fetch(`${API_URL}${EVENTS_ENDPOINT}`, {
    method: "GET",
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  const {events: data} = await response.json();

  if (!Array.isArray(data)) {
    throw new Error("Unexpected response shape from events endpoint");
  }

  return data as EventItem[];
}

async function loadEvents(): Promise<void> {
  const loadingState = document.getElementById("loadingState");
  const errorState = document.getElementById("errorState");
  const emptyState = document.getElementById("emptyState");
  const grid = document.getElementById("eventsGrid");

  loadingState?.classList.remove("hidden");
  errorState?.classList.add("hidden");
  emptyState?.classList.add("hidden");
  grid?.classList.remove("hidden");
  if (grid) grid.innerHTML = "";

  try {
    allEvents = await fetchEvents();
    renderCategoryChips(allEvents);
    renderEvents();
  } catch (err) {
    const errorMessage = document.getElementById("errorMessage");
    if (errorMessage) {
      errorMessage.textContent =
        err instanceof Error ? err.message : "Something went wrong. Please try again.";
    }
    errorState?.classList.remove("hidden");
    grid?.classList.add("hidden");
  } finally {
    loadingState?.classList.add("hidden");
  }
}

/* ============================================================
   Category chips
   ============================================================ */

function renderCategoryChips(events: EventItem[]): void {
  const container = document.getElementById("categoryChips");
  if (!container) return;

  const seen = new Map<number, string>();
  events.forEach((event) => {
    if (!seen.has(event.category.id)) {
      seen.set(event.category.id, event.category.name);
    }
  });

  // Clear everything except the "All" chip
  container.innerHTML = "";

  const allChip = document.createElement("button");
  allChip.type = "button";
  allChip.className = "chip chip--active";
  allChip.dataset.categoryId = "all";
  allChip.textContent = "All";
  container.appendChild(allChip);

  seen.forEach((name, id) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.dataset.categoryId = String(id);
    chip.textContent = name;
    container.appendChild(chip);
  });

  container.addEventListener("click", (e) => {
    const target = (e.target as HTMLElement).closest<HTMLButtonElement>(".chip");
    if (!target) return;

    container.querySelectorAll(".chip").forEach((el) => el.classList.remove("chip--active"));
    target.classList.add("chip--active");

    const categoryId = target.dataset.categoryId;
    activeCategoryId = categoryId === "all" ? "all" : Number(categoryId);
    renderEvents();
  });
}

/* ============================================================
   Filtering, searching, sorting
   ============================================================ */

function getFilteredEvents(): EventItem[] {
  let result = [...allEvents];

  if (activeCategoryId !== "all") {
    result = result.filter((event) => event.category_id === activeCategoryId);
  }

  if (searchQuery.trim()) {
    const query = searchQuery.trim().toLowerCase();
    result = result.filter(
      (event) =>
        event.title.toLowerCase().includes(query) ||
        event.location.toLowerCase().includes(query)
    );
  }

  result = sortEvents(result, activeSort);

  return result;
}

function sortEvents(events: EventItem[], sort: SortOption): EventItem[] {
  const sorted = [...events];

  switch (sort) {
    case "date-asc":
      sorted.sort((a, b) => parseEventDate(a.event_date) - parseEventDate(b.event_date));
      break;
    case "price-asc":
      sorted.sort((a, b) => a.ticket_price - b.ticket_price);
      break;
    case "price-desc":
      sorted.sort((a, b) => b.ticket_price - a.ticket_price);
      break;
    case "availability":
      sorted.sort((a, b) => b.available_tickets - a.available_tickets);
      break;
  }

  return sorted;
}

function parseEventDate(value: string): number {
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? Infinity : timestamp;
}

/* ============================================================
   Rendering events
   ============================================================ */

function formatDate(value: string): string {
  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) return value;

  return new Date(timestamp).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatPrice(value: number): string {
  return `$${value.toLocaleString("en-US")}`;
}

function renderEvents(): void {
  const grid = document.getElementById("eventsGrid");
  const emptyState = document.getElementById("emptyState");
  const resultsCount = document.getElementById("resultsCount");
  if (!grid) return;

  const filtered = getFilteredEvents();

  if (resultsCount) {
    resultsCount.textContent = `${filtered.length} event${filtered.length === 1 ? "" : "s"} found`;
  }

  if (filtered.length === 0) {
    grid.innerHTML = "";
    emptyState?.classList.remove("hidden");
    return;
  }

  emptyState?.classList.add("hidden");
  grid.innerHTML = filtered.map(renderEventCard).join("");

  grid.querySelectorAll<HTMLElement>(".event-card").forEach((card) => {
    card.addEventListener("click", () => {
      const id = Number(card.dataset.eventId);
      const event = filtered.find((e) => e.id === id);
      if (event) openModal(event);
    });
  });
}

function renderEventCard(event: EventItem): string {
  const isSoldOut = event.available_tickets <= 0;
  const isLowStock = !isSoldOut && event.available_tickets <= LOW_STOCK_THRESHOLD;

  const imageHtml = event.poster
    ? `<div class="event-card__image" style="background-image: url('${escapeHtml(event.poster)}')">`
    : `<div class="event-card__image event-card__image--fallback">`;

  return `
    <div class="event-card" data-event-id="${event.id}" tabindex="0">
      ${imageHtml}
        <span class="event-card__category">${escapeHtml(event.category.name)}</span>
        ${isSoldOut ? `<span class="event-card__sold-out">Sold Out</span>` : ""}
      </div>
      <div class="event-card__body">
        <span class="event-card__date">${formatDate(event.event_date)}</span>
        <h3 class="event-card__title">${escapeHtml(event.title)}</h3>
        <p class="event-card__venue">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 10c0 7-9 12-9 12s-9-5-9-12a9 9 0 1 1 18 0z"></path>
            <circle cx="12" cy="10" r="3"></circle>
          </svg>
          ${escapeHtml(event.location)}
        </p>
        <div class="event-card__footer">
          <span class="event-card__price">${formatPrice(event.ticket_price)} <span>/ ticket</span></span>
          <span class="event-card__availability ${isLowStock ? "event-card__availability--low" : ""}">
            ${isSoldOut ? "Sold out" : `${event.available_tickets} left`}
          </span>
        </div>
      </div>
    </div>
  `;
}

function escapeHtml(value: string): string {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}

/* ============================================================
   Modal
   ============================================================ */

function openModal(event: EventItem): void {
  const overlay = document.getElementById("modalOverlay");
  const poster = document.getElementById("modalPoster");
  const category = document.getElementById("modalCategory");
  const title = document.getElementById("modalTitle");
  const description = document.getElementById("modalDescription");
  const date = document.getElementById("modalDate");
  const location = document.getElementById("modalLocation");
  const availability = document.getElementById("modalAvailability");
  const price = document.getElementById("modalPrice");
  const bookBtn = document.getElementById("modalBookBtn") as HTMLButtonElement | null;

  if (poster) {
    if (event.poster) {
      poster.style.backgroundImage = `url('${event.poster}')`;
      poster.classList.remove("modal__poster--fallback");
    } else {
      poster.style.backgroundImage = "";
      poster.classList.add("modal__poster--fallback");
    }
  }

  if (category) category.textContent = event.category.name;
  if (title) title.textContent = event.title;
  if (description) description.textContent = event.description;
  if (date) date.textContent = formatDate(event.event_date);
  if (location) location.textContent = event.location;
  if (availability) {
    availability.textContent =
      event.available_tickets > 0
        ? `${event.available_tickets} tickets available`
        : "Sold out";
  }
  if (price) price.textContent = formatPrice(event.ticket_price);

  if (bookBtn) {
    const isSoldOut = event.available_tickets <= 0;
    bookBtn.disabled = isSoldOut;
    bookBtn.textContent = isSoldOut ? "Sold Out" : "Book Now";
    bookBtn.onclick = () => {
      // TODO: navigate to checkout/seat-selection flow with event.id
      window.location.href = `/src/pages/booking?eventId=${event.id}`
      console.log("Booking event:", event.id);
    };
  }

  overlay?.classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function closeModal(): void {
  const overlay = document.getElementById("modalOverlay");
  overlay?.classList.add("hidden");
  document.body.style.overflow = "";
}

function initModal(): void {
  const overlay = document.getElementById("modalOverlay");
  const closeBtn = document.getElementById("modalClose");

  closeBtn?.addEventListener("click", closeModal);

  overlay?.addEventListener("click", (e) => {
    if (e.target === overlay) closeModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });
}

/* ============================================================
   Search, sort, retry, reset
   ============================================================ */

function initSearch(): void {
  const input = document.getElementById("searchInput") as HTMLInputElement | null;
  let debounceTimer: number | undefined;

  input?.addEventListener("input", () => {
    window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
      searchQuery = input.value;
      renderEvents();
    }, 250);
  });
}

function initSort(): void {
  const select = document.getElementById("sortSelect") as HTMLSelectElement | null;
  select?.addEventListener("change", () => {
    activeSort = select.value as SortOption;
    renderEvents();
  });
}

function initRetry(): void {
  document.getElementById("retryBtn")?.addEventListener("click", () => {
    void loadEvents();
  });
}

function initResetFilters(): void {
  document.getElementById("resetFiltersBtn")?.addEventListener("click", () => {
    activeCategoryId = "all";
    searchQuery = "";

    const searchInput = document.getElementById("searchInput") as HTMLInputElement | null;
    if (searchInput) searchInput.value = "";

    document.querySelectorAll(".chip").forEach((el) => el.classList.remove("chip--active"));
    document.querySelector('.chip[data-category-id="all"]')?.classList.add("chip--active");

    renderEvents();
  });
}

/* ============================================================
   Init
   ============================================================ */

document.addEventListener("DOMContentLoaded", () => {
  initThemeToggle();
  initSearch();
  initSort();
  initModal();
  initRetry();
  initResetFilters();
  void loadEvents();
});