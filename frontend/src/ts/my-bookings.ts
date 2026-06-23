type Theme = "light" | "dark";
type BookingStatus = "upcoming" | "past" | "cancelled";

interface Category {
  id: number;
  name: string;
}

interface EventItem {
  id: number;
  title: string;
  description: string;
  location: string;
  event_date: string;
  ticket_price: number;
  available_tickets: number;
  poster: string | null;
  category_id: number;
  category: Category;
  created_at: string;
  updated_at: string;
}

interface Booking {
  id: number;
  event_id: number;
  event: EventItem;
  quantity: number;
  total_price: number;
  reference: string;
  status: "confirmed" | "cancelled";
  created_at: string;
}

const API_URL = import.meta.env.VITE_API_URL;
const THEME_KEY = "stagepass-theme";
const BOOKINGS_ENDPOINT = "/bookings";

let allBookings: Booking[] = [];
let searchQuery = "";

/* ---------- Theme toggle ---------- */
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

/* ---------- Data fetching ---------- */
async function fetchBookings(id: number): Promise<Booking[]> {
  const response = await fetch(`${API_URL}${BOOKINGS_ENDPOINT}/${id}`, {
    method: 'GET',
    credentials: 'include',
    // headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  const {bookings: data} = await response.json();
  if (!Array.isArray(data)) {
    throw new Error("Unexpected response shape from bookings endpoint");
  }

  return data as Booking[];
}

async function loadBookings(): Promise<void> {
  const loadingState = document.getElementById("loadingState");
  const errorState = document.getElementById("errorState");
  const emptyState = document.getElementById("emptyState");
  const noResultsState = document.getElementById("noResultsState");
  const list = document.getElementById("bookingsList");
  const userId = await cookieStore.get('userId');

  loadingState?.classList.remove("hidden");
  errorState?.classList.add("hidden");
  emptyState?.classList.add("hidden");
  noResultsState?.classList.add("hidden");
  list?.classList.remove("hidden");
  if (list) list.innerHTML = "";

  try {
    allBookings = await fetchBookings(Number(userId?.value));
    renderBookings();
  } catch (err) {
    const errorMessage = document.getElementById("errorMessage");
    if (errorMessage) {
      errorMessage.textContent =
        err instanceof Error ? err.message : "Something went wrong. Please try again.";
    }
    errorState?.classList.remove("hidden");
    list?.classList.add("hidden");
  } finally {
    loadingState?.classList.add("hidden");
  }
}

/* ---------- Status / formatting helpers ---------- */
function getBookingStatus(booking: Booking): BookingStatus {
  if (booking.status === "cancelled") return "cancelled";
  const eventTime = Date.parse(booking.event.event_date);
  if (Number.isNaN(eventTime)) return "upcoming";
  return eventTime >= Date.now() ? "upcoming" : "past";
}

function formatDateFull(value: string): string {
  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) return value;
  return new Date(timestamp).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatMonthShort(value: string): string {
  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) return "—";
  return new Date(timestamp).toLocaleDateString("en-US", { month: "short" }).toUpperCase();
}

function formatDayNumber(value: string): string {
  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) return "—";
  return String(new Date(timestamp).getDate());
}

function formatPrice(value: number): string {
  return `$${value.toLocaleString("en-US")}`;
}

function escapeHtml(value: string): string {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}

/* ---------- Filtering + sorting ---------- */
function getFilteredBookings(): Booking[] {
  let result = [...allBookings];

  if (searchQuery.trim()) {
    const query = searchQuery.trim().toLowerCase();
    result = result.filter(
      (b) =>
        b.event.title.toLowerCase().includes(query) ||
        b.event.location.toLowerCase().includes(query)
    );
  }

  // Sort by event date ascending (soonest first); past events naturally fall
  // after upcoming ones once we re-sort by absolute distance from "now".
  const now = Date.now();
  result.sort((a, b) => {
    const aTime = Date.parse(a.event.event_date) || 0;
    const bTime = Date.parse(b.event.event_date) || 0;
    return Math.abs(aTime - now) - Math.abs(bTime - now);
  });

  return result;
}

/* ---------- Rendering ---------- */
function renderBookings(): void {
  const list = document.getElementById("bookingsList");
  const emptyState = document.getElementById("emptyState");
  const noResultsState = document.getElementById("noResultsState");
  if (!list) return;

  if (allBookings.length === 0) {
    list.innerHTML = "";
    emptyState?.classList.remove("hidden");
    noResultsState?.classList.add("hidden");
    return;
  }

  const filtered = getFilteredBookings();
  emptyState?.classList.add("hidden");

  if (filtered.length === 0) {
    list.innerHTML = "";
    noResultsState?.classList.remove("hidden");
    return;
  }

  noResultsState?.classList.add("hidden");
  list.innerHTML = filtered.map(renderBookingCard).join("");

  list.querySelectorAll<HTMLElement>(".booking-card").forEach((card) => {
    card.addEventListener("click", () => {
      const id = Number(card.dataset.bookingId);
      const booking = filtered.find((b) => b.id === id);
      if (booking) openTicketModal(booking);
    });
  });
}

function renderBookingCard(booking: Booking): string {
  const status = getBookingStatus(booking);
  const badgeClass = `badge--${status}`;
  const badgeText = status === "upcoming" ? "Upcoming" : status === "past" ? "Past" : "Cancelled";

  return `
    <div class="booking-card" data-booking-id="${booking.id}" tabindex="0">
      <div class="booking-card__date-block">
        <span class="booking-card__date-month">${formatMonthShort(booking.event.event_date)}</span>
        <span class="booking-card__date-day">${formatDayNumber(booking.event.event_date)}</span>
      </div>
      <div class="booking-card__info">
        <div class="booking-card__title">${escapeHtml(booking.event.title)}</div>
        <div class="booking-card__meta">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 10c0 7-9 12-9 12s-9-5-9-12a9 9 0 1 1 18 0z"></path>
            <circle cx="12" cy="10" r="3"></circle>
          </svg>
          <span>${escapeHtml(booking.event.location)}</span>
          <span>· ${booking.quantity} ticket${booking.quantity === 1 ? "" : "s"}</span>
        </div>
      </div>
      <div class="booking-card__right">
        <span class="badge ${badgeClass}">${badgeText}</span>
        <span class="booking-card__price">${formatPrice(booking.total_price)}</span>
      </div>
      <svg class="booking-card__chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="9 18 15 12 9 6"></polyline>
      </svg>
    </div>
  `;
}

/* ---------- Ticket detail modal ---------- */
let activeBooking: Booking | null = null;

function openTicketModal(booking: Booking): void {
  activeBooking = booking;
  const status = getBookingStatus(booking);

  setText("ticketStatus", status === "upcoming" ? "Upcoming" : status === "past" ? "Attended" : "Cancelled");
  setText("ticketModalTitle", booking.event.title);
  setText("ticketVenue", booking.event.location);
  setText("ticketDate", formatDateFull(booking.event.event_date));
  setText("ticketQuantity", String(booking.quantity));
  setText("ticketTotal", formatPrice(booking.total_price));
  setText("ticketRef", booking.reference);

  document.getElementById("ticketModalOverlay")?.classList.remove("hidden");
}

function closeTicketModal(): void {
  document.getElementById("ticketModalOverlay")?.classList.add("hidden");
  activeBooking = null;
}

function setText(id: string, value: string): void {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function initTicketModal(): void {
  document.getElementById("ticketModalClose")?.addEventListener("click", closeTicketModal);

  document.getElementById("ticketModalOverlay")?.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).id === "ticketModalOverlay") closeTicketModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeTicketModal();
  });

  document.getElementById("ticketDownloadBtn")?.addEventListener("click", () => {
    if (!activeBooking) return;
    // TODO: replace with real PDF/e-ticket generation or download endpoint
    showToast(`E-ticket for "${activeBooking.event.title}" downloading...`);
  });
}

/* ---------- Search ---------- */
function initSearch(): void {
  const input = document.getElementById("searchInput") as HTMLInputElement | null;
  let debounceTimer: number | undefined;

  input?.addEventListener("input", () => {
    window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
      searchQuery = input.value;
      renderBookings();
    }, 250);
  });
}

/* ---------- Retry ---------- */
function initRetry(): void {
  document.getElementById("retryBtn")?.addEventListener("click", () => {
    void loadBookings();
  });
}

/* ---------- Toast ---------- */
let toastTimer: number | undefined;

function showToast(message: string): void {
  const toast = document.getElementById("toast");
  const messageEl = document.getElementById("toastMessage");
  if (!toast || !messageEl) return;

  messageEl.textContent = message;
  toast.classList.remove("hidden");

  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.classList.add("hidden");
  }, 2800);
}

/* ---------- Init ---------- */
document.addEventListener("DOMContentLoaded", () => {
  initThemeToggle();
  initSearch();
  initTicketModal();
  initRetry();
  void loadBookings();
});