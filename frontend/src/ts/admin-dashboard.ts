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
  event_date: string;
  ticket_price: number;
  available_tickets: number;
  poster: string | null;
  category_id: number;
  category: Category;
  created_at: string;
  updated_at: string;
}

type Theme = "light" | "dark";
type ViewName = "dashboard" | "events" | "settings";

/* ============================================================
   Constants
   ============================================================ */

const API_URL = import.meta.env.VITE_API_URL;
const THEME_KEY = "stagepass-theme";
const EVENTS_ENDPOINT = "/events";
const CATEGORIES_ENDPOINT = "/categories";
const LOW_STOCK_THRESHOLD = 20;

/* ============================================================
   State
   ============================================================ */

let allEvents: EventItem[] = [];
let allCategories: Category[] = [];
let activeCategoryFilter: number | "all" = "all";
let eventSearchQuery = "";
let editingEventId: number | null = null;
let deletingEventId: number | null = null;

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
   Sidebar / view routing
   ============================================================ */

const viewTitles: Record<ViewName, string> = {
  dashboard: "Dashboard",
  events: "Events",
  settings: "Settings",
};

function switchView(view: ViewName): void {
  document.querySelectorAll<HTMLElement>(".view").forEach((el) => {
    el.classList.remove("view--active");
  });
  document.getElementById(`view-${view}`)?.classList.add("view--active");

  document.querySelectorAll<HTMLButtonElement>(".nav-item[data-view]").forEach((btn) => {
    btn.classList.toggle("nav-item--active", btn.dataset.view === view);
  });

  const pageTitle = document.getElementById("pageTitle");
  if (pageTitle) pageTitle.textContent = viewTitles[view];

  closeMobileSidebar();
}

function initSidebarNav(): void {
  document.querySelectorAll<HTMLButtonElement>(".nav-item[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const view = btn.dataset.view as ViewName | undefined;
      if (view) switchView(view);
    });
  });

  // "View all" link from dashboard panel to events view
  document.querySelectorAll<HTMLElement>("[data-nav]").forEach((el) => {
    el.addEventListener("click", () => {
      const view = el.dataset.nav as ViewName | undefined;
      if (view) switchView(view);
    });
  });
}

function initSidebarCollapse(): void {
  const layout = document.querySelector(".layout");
  const collapseBtn = document.getElementById("sidebarCollapse");

  collapseBtn?.addEventListener("click", () => {
    layout?.classList.toggle("is-collapsed");
  });
}

function openMobileSidebar(): void {
  document.querySelector(".layout")?.classList.add("is-mobile-open");
}

function closeMobileSidebar(): void {
  document.querySelector(".layout")?.classList.remove("is-mobile-open");
}

function initMobileSidebar(): void {
  document.getElementById("mobileMenuBtn")?.addEventListener("click", openMobileSidebar);
  document.getElementById("sidebarOverlay")?.addEventListener("click", closeMobileSidebar);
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

  console.log(data)

  if (!Array.isArray(data)) {
    throw new Error("Unexpected response shape from events endpoint");
  }

  return data as EventItem[];
}

async function fetchCategories(): Promise<Category[]> {
  try {
    const response = await fetch(`${API_URL}${CATEGORIES_ENDPOINT}`, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return [];
    const {categories: data} = await response.json();
    return Array.isArray(data) ? (data as Category[]) : [];
  } catch {
    return [];
  }
}

async function createEvent(payload: Partial<EventItem>): Promise<EventItem> {
  const response = await fetch(`${API_URL}${EVENTS_ENDPOINT}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error(`Failed to create event (${response.status})`);
  return (await response.json()) as EventItem;
}

async function updateEvent(id: number, payload: Partial<EventItem>): Promise<EventItem> {
  const response = await fetch(`${API_URL}${EVENTS_ENDPOINT}/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error(`Failed to update event (${response.status})`);
  return (await response.json()) as EventItem;
}

async function deleteEvent(id: number): Promise<void> {
  const response = await fetch(`${API_URL}${EVENTS_ENDPOINT}/${id}`, { method: "DELETE" });
  if (!response.ok) throw new Error(`Failed to delete event (${response.status})`);
}

async function loadAll(): Promise<void> {
  showTableLoading(true);
  try {
    const [events, categories] = await Promise.all([fetchEvents(), fetchCategories()]);
    allEvents = events;
    allCategories = categories.length > 0 ? categories : deriveCategoriesFromEvents(events);

    populateCategoryFilter();
    populateCategorySelect();
    renderDashboard();
    renderEventsTable();
  } catch (err) {
    showToast(err instanceof Error ? err.message : "Failed to load data");
  } finally {
    showTableLoading(false);
  }
}

function deriveCategoriesFromEvents(events: EventItem[]): Category[] {
  const seen = new Map<number, string>();
  events.forEach((event) => {
    if (!seen.has(event.category.id)) {
      seen.set(event.category.id, event.category.name);
    }
  });
  return Array.from(seen.entries()).map(([id, name]) => ({ id, name }));
}

/* ============================================================
   Dashboard rendering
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

function renderDashboard(): void {
  const totalEvents = allEvents.length;
  const lowStockCount = allEvents.filter((e) => e.available_tickets <= LOW_STOCK_THRESHOLD).length;

  setText("kpiTotalEvents", String(totalEvents));
  setText("kpiTicketsSold", "—");
  setText("kpiRevenue", "—");
  setText("kpiLowStock", String(lowStockCount));

  renderUpcomingEvents();
  renderCategoryBreakdown();
}

function setText(id: string, value: string): void {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function renderUpcomingEvents(): void {
  const container = document.getElementById("upcomingEventsList");
  if (!container) return;

  const upcoming = [...allEvents]
    .sort((a, b) => (Date.parse(a.event_date) || 0) - (Date.parse(b.event_date) || 0))
    .slice(0, 5);

  if (upcoming.length === 0) {
    container.innerHTML = `<p class="muted-text">No upcoming events yet.</p>`;
    return;
  }

  container.innerHTML = upcoming
    .map((event) => {
      const thumbStyle = event.poster
        ? `style="background-image: url('${escapeHtml(event.poster)}')"`
        : "";
      return `
        <div class="upcoming-item">
          <div class="upcoming-item__thumb" ${thumbStyle}></div>
          <div class="upcoming-item__info">
            <div class="upcoming-item__title">${escapeHtml(event.title)}</div>
            <div class="upcoming-item__meta">${formatDate(event.event_date)} · ${escapeHtml(event.location)}</div>
          </div>
          <span class="upcoming-item__price">${formatPrice(event.ticket_price)}</span>
        </div>
      `;
    })
    .join("");
}

function renderCategoryBreakdown(): void {
  const container = document.getElementById("categoryBreakdown");
  if (!container) return;

  const counts = new Map<string, number>();
  allEvents.forEach((event) => {
    counts.set(event.category.name, (counts.get(event.category.name) ?? 0) + 1);
  });

  if (counts.size === 0) {
    container.innerHTML = `<p class="muted-text">No category data yet.</p>`;
    return;
  }

  const max = Math.max(...counts.values());

  container.innerHTML = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => {
      const pct = max > 0 ? Math.round((count / max) * 100) : 0;
      return `
        <div class="category-row">
          <span class="category-row__name">${escapeHtml(name)}</span>
          <div class="category-row__bar-track">
            <div class="category-row__bar-fill" style="width: ${pct}%"></div>
          </div>
          <span class="category-row__count">${count}</span>
        </div>
      `;
    })
    .join("");
}

/* ============================================================
   Events table
   ============================================================ */

function populateCategoryFilter(): void {
  const select = document.getElementById("categoryFilterSelect") as HTMLSelectElement | null;
  if (!select) return;

  const currentValue = select.value;
  select.innerHTML = `<option value="all">All categories</option>`;
  allCategories.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = String(cat.id);
    opt.textContent = cat.name;
    select.appendChild(opt);
  });
  select.value = currentValue || "all";
}

function populateCategorySelect(): void {
  const select = document.getElementById("eventCategory") as HTMLSelectElement | null;
  if (!select) return;

  select.innerHTML = "";
  const selected = document.createElement("option")
  selected.textContent = 'Select Category'
  selected.value = ''
  selected.selected = true
  selected.disabled = true
  select.appendChild(selected)
  allCategories.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = String(cat.id);
    opt.textContent = cat.name;
    select.appendChild(opt);
  });
}

function getFilteredEvents(): EventItem[] {
  let result = [...allEvents];

  if (activeCategoryFilter !== "all") {
    result = result.filter((e) => e.category_id === activeCategoryFilter);
  }

  if (eventSearchQuery.trim()) {
    const query = eventSearchQuery.trim().toLowerCase();
    result = result.filter(
      (e) =>
        e.title.toLowerCase().includes(query) ||
        e.location.toLowerCase().includes(query)
    );
  }

  return result.sort((a, b) => (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0));
}

function renderEventsTable(): void {
  const tbody = document.getElementById("eventsTableBody");
  const emptyState = document.getElementById("tableEmptyState");
  if (!tbody) return;

  const filtered = getFilteredEvents();

  if (filtered.length === 0) {
    tbody.innerHTML = "";
    emptyState?.classList.remove("hidden");
    return;
  }

  emptyState?.classList.add("hidden");

  tbody.innerHTML = filtered.map(renderEventRow).join("");

  tbody.querySelectorAll<HTMLButtonElement>("[data-edit-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = Number(btn.dataset.editId);
      const event = allEvents.find((e) => e.id === id);
      if (event) openEventModal(event);
    });
  });

  tbody.querySelectorAll<HTMLButtonElement>("[data-delete-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = Number(btn.dataset.deleteId);
      const event = allEvents.find((e) => e.id === id);
      if (event) openDeleteModal(event);
    });
  });
}

function renderEventRow(event: EventItem): string {
  const isSoldOut = event.available_tickets <= 0;
  const isLowStock = !isSoldOut && event.available_tickets <= LOW_STOCK_THRESHOLD;
  const badgeClass = isSoldOut || isLowStock ? "badge--low" : "badge--ok";
  const badgeText = isSoldOut ? "Sold out" : `${event.available_tickets} left`;



  const thumbStyle = event.poster
    ? `style="background-image: url('${escapeHtml(event.poster)}')"`
    : "";

  return `
    <tr>
      <td>
        <div class="event-cell">
          <div class="event-cell__thumb" ${thumbStyle}></div>
          <div>
            <div class="event-cell__title">${escapeHtml(event.title)}</div>
            <div class="event-cell__location">${escapeHtml(event.location)}</div>
          </div>
        </div>
      </td>
      <td><span class="badge">${escapeHtml(event.category.name)}</span></td>
      <td>${formatDate(event.event_date)}</td>
      <td>${formatPrice(event.ticket_price)}</td>
      <td><span class="badge ${badgeClass}">${badgeText}</span></td>
      <td>
        <div class="row-actions">
          <button class="icon-btn" data-edit-id="${event.id}" aria-label="Edit event" type="button">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
            </svg>
          </button>
          <button class="icon-btn icon-btn--danger" data-delete-id="${event.id}" aria-label="Delete event" type="button">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
              <path d="M10 11v6M14 11v6"></path>
            </svg>
          </button>
        </div>
      </td>
    </tr>
  `;
}

function escapeHtml(value: string): string {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}

function showTableLoading(show: boolean): void {
  document.getElementById("tableLoadingState")?.classList.toggle("hidden", !show);
}

/* ============================================================
   Toolbar: search / filter
   ============================================================ */

function initEventToolbar(): void {
  const searchInput = document.getElementById("eventSearchInput") as HTMLInputElement | null;
  const categorySelect = document.getElementById("categoryFilterSelect") as HTMLSelectElement | null;
  let debounceTimer: number | undefined;

  searchInput?.addEventListener("input", () => {
    window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
      eventSearchQuery = searchInput.value;
      renderEventsTable();
    }, 250);
  });

  categorySelect?.addEventListener("change", () => {
    activeCategoryFilter = categorySelect.value === "all" ? "all" : Number(categorySelect.value);
    renderEventsTable();
  });

  document.getElementById("addEventBtn")?.addEventListener("click", () => {
    openEventModal(null);
  });
}

/* ============================================================
   Add / Edit Event modal
   ============================================================ */

function dateToInputValue(value: string): string {
  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) return "";
  return new Date(timestamp).toISOString().slice(0, 10);
}

function openEventModal(event: EventItem | null): void {
  editingEventId = event?.id ?? null;

  const title = document.getElementById("eventModalTitle");
  if (title) title.textContent = event ? "Edit Event" : "Add Event";

  setInputValue("eventTitle", event?.title ?? "");
  setInputValue("eventDescription", event?.description ?? "");
  setInputValue("eventLocation", event?.location ?? "");
  setInputValue("eventCategory", event ? String(event.category_id) : "");
  setInputValue("eventDate", event ? dateToInputValue(event.event_date) : "");
  setInputValue("eventPrice", event ? String(event.ticket_price) : "");
  setInputValue("eventTickets", event ? String(event.available_tickets) : "");
  setInputValue("eventPoster", event?.poster ?? "");

  clearAllFieldErrors();

  document.getElementById("eventModalOverlay")?.classList.remove("hidden");
}

function closeEventModal(): void {
  document.getElementById("eventModalOverlay")?.classList.add("hidden");
  editingEventId = null;
}

function setInputValue(id: string, value: string): void {
  const el = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null;
  if (el) el.value = value;
}

function getInputValue(id: string): string {
  const el = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null;
  return el?.value.trim() ?? "";
}

function setFieldError(inputId: string, errorId: string, message: string): void {
  document.getElementById(inputId)?.classList.add("is-invalid");
  const errorEl = document.getElementById(errorId);
  if (errorEl) errorEl.textContent = message;
}

function clearFieldError(inputId: string, errorId: string): void {
  document.getElementById(inputId)?.classList.remove("is-invalid");
  const errorEl = document.getElementById(errorId);
  if (errorEl) errorEl.textContent = "";
}

function clearAllFieldErrors(): void {
  const pairs: Array<[string, string]> = [
    ["eventTitle", "eventTitleError"],
    ["eventDescription", "eventDescriptionError"],
    ["eventLocation", "eventLocationError"],
    ["eventCategory", "eventCategoryError"],
    ["eventDate", "eventDateError"],
    ["eventPrice", "eventPriceError"],
    ["eventTickets", "eventTicketsError"],
  ];
  pairs.forEach(([inputId, errorId]) => clearFieldError(inputId, errorId));
}

function validateEventForm(): boolean {
  let isValid = true;

  const title = getInputValue("eventTitle");
  const description = getInputValue("eventDescription");
  const location = getInputValue("eventLocation");
  const categoryId = getInputValue("eventCategory");
  const date = getInputValue("eventDate");
  const price = getInputValue("eventPrice");
  const tickets = getInputValue("eventTickets");

  if (!title) {
    setFieldError("eventTitle", "eventTitleError", "Title is required");
    isValid = false;
  } else {
    clearFieldError("eventTitle", "eventTitleError");
  }

  if (!description) {
    setFieldError("eventDescription", "eventDescriptionError", "Description is required");
    isValid = false;
  } else {
    clearFieldError("eventDescription", "eventDescriptionError");
  }

  if (!location) {
    setFieldError("eventLocation", "eventLocationError", "Location is required");
    isValid = false;
  } else {
    clearFieldError("eventLocation", "eventLocationError");
  }

  if (!categoryId) {
    setFieldError("eventCategory", "eventCategoryError", "Choose a category");
    isValid = false;
  } else {
    clearFieldError("eventCategory", "eventCategoryError");
  }

  if (!date) {
    setFieldError("eventDate", "eventDateError", "Event date is required");
    isValid = false;
  } else {
    clearFieldError("eventDate", "eventDateError");
  }

  if (!price || Number(price) < 0) {
    setFieldError("eventPrice", "eventPriceError", "Enter a valid price");
    isValid = false;
  } else {
    clearFieldError("eventPrice", "eventPriceError");
  }

  if (!tickets || Number(tickets) < 0) {
    setFieldError("eventTickets", "eventTicketsError", "Enter a valid ticket count");
    isValid = false;
  } else {
    clearFieldError("eventTickets", "eventTicketsError");
  }

  return isValid;
}

function initEventModal(): void {
  document.getElementById("eventModalClose")?.addEventListener("click", closeEventModal);
  document.getElementById("eventCancelBtn")?.addEventListener("click", closeEventModal);

  document.getElementById("eventModalOverlay")?.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).id === "eventModalOverlay") closeEventModal();
  });

  const form = document.getElementById("eventForm") as HTMLFormElement | null;
  const saveBtn = document.getElementById("eventSaveBtn") as HTMLButtonElement | null;
  const btnLabel = saveBtn?.querySelector<HTMLSpanElement>(".btn-label");

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!validateEventForm() || !saveBtn) return;

    const payload: Partial<EventItem> = {
      title: getInputValue("eventTitle"),
      description: getInputValue("eventDescription"),
      location: getInputValue("eventLocation"),
      category_id: Number(getInputValue("eventCategory")),
      event_date: getInputValue("eventDate"),
      ticket_price: Number(getInputValue("eventPrice")),
      available_tickets: Number(getInputValue("eventTickets")),
      poster: getInputValue("eventPoster") || null,
    };

    saveBtn.disabled = true;
    if (btnLabel) btnLabel.textContent = "Saving...";

    try {
      if (editingEventId !== null) {
        await updateEvent(editingEventId, payload);
        showToast("Event updated");
      } else {
        await createEvent(payload);
        showToast("Event created");
      }
      closeEventModal();
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save event");
    } finally {
      saveBtn.disabled = false;
      if (btnLabel) btnLabel.textContent = "Save Event";
    }
  });
}

/* ============================================================
   Delete confirmation modal
   ============================================================ */

function openDeleteModal(event: EventItem): void {
  deletingEventId = event.id;
  const nameEl = document.getElementById("deleteEventName");
  if (nameEl) nameEl.textContent = `"${event.title}" will be permanently removed.`;
  document.getElementById("deleteModalOverlay")?.classList.remove("hidden");
}

function closeDeleteModal(): void {
  document.getElementById("deleteModalOverlay")?.classList.add("hidden");
  deletingEventId = null;
}

function initDeleteModal(): void {
  document.getElementById("deleteCancelBtn")?.addEventListener("click", closeDeleteModal);

  document.getElementById("deleteModalOverlay")?.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).id === "deleteModalOverlay") closeDeleteModal();
  });

  document.getElementById("deleteConfirmBtn")?.addEventListener("click", async () => {
    if (deletingEventId === null) return;
    const btn = document.getElementById("deleteConfirmBtn") as HTMLButtonElement | null;
    if (btn) btn.disabled = true;

    try {
      await deleteEvent(deletingEventId);
      showToast("Event deleted");
      closeDeleteModal();
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to delete event");
    } finally {
      if (btn) btn.disabled = false;
    }
  });
}

/* ============================================================
   Toast
   ============================================================ */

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

/* ============================================================
   Init
   ============================================================ */

document.addEventListener("DOMContentLoaded", () => {
  initThemeToggle();
  initSidebarNav();
  initSidebarCollapse();
  initMobileSidebar();
  initEventToolbar();
  initEventModal();
  initDeleteModal();
  void loadAll();
});