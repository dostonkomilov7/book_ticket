type Theme = "light" | "dark";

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

const API_URL = import.meta.env.VITE_API_URL;
const THEME_KEY = "stagepass-theme";
const SERVICE_FEE_RATE = 0.05;
const MAX_QUANTITY = 10;

let currentEvent: EventItem | null = null;
let quantity = 1;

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

/* ---------- Get event id from URL ---------- */
function getEventIdFromUrl(): number | null {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("eventId");
    return id ? Number(id) : null;
}

/* ---------- Fetch event ---------- */
async function fetchEvent(id: number): Promise<EventItem> {
    const response = await fetch(`${API_URL}/events/${id}`, {
        headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error(`Failed to load event (${response.status})`);

    const { event: data } = await response.json()

    return data[0] as EventItem;
}

async function fetchUser(id: number): Promise<any> {
    const response = await fetch(`${API_URL}/users/${id}`, {
        headers: { Accept: "application/json" },
    });
    if (!response.ok) throw new Error(`Failed to load event (${response.status})`);

    const { user: data } = await response.json()

    return data;
}

async function setUserInfo() {
    const id = await cookieStore.get('userId')
    const userData = await fetchUser(Number(id?.value))

    const fullName = document.getElementById('fullName') as HTMLInputElement
    const email = document.getElementById('email') as HTMLInputElement
    const phone = document.getElementById('phone') as HTMLInputElement

    fullName.value = userData.full_name
    email.value = userData.email
    phone.value = userData.phone
}

function formatDate(value: string): string {
    const timestamp = Date.parse(value);
    if (Number.isNaN(timestamp)) return value;
    return new Date(timestamp).toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
    });
}

function formatPrice(value: number): string {
    return `${value.toLocaleString("uz-UZ", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} UZS`;
}

async function loadEvent(): Promise<void> {
    const id = getEventIdFromUrl();
    await setUserInfo();

    if (!id) {
        showToast("No event selected");
        return;
    }

    try {
        currentEvent = await fetchEvent(id);
        renderEventStrip(currentEvent);
        renderQuantitySection(currentEvent);
        updateSummary();
    } catch (err) {
        showToast(err instanceof Error ? err.message : "Failed to load event");
    }
}

function renderEventStrip(event: EventItem): void {
    setText("eventTitle", event.title);
    setText("eventMeta", `${formatDate(event.event_date)} · ${event.location}`);

    const thumb = document.getElementById("eventThumb");
    if (thumb && event.poster) {
        thumb.style.backgroundImage = `url('${event.poster}')`;
    }
}

function renderQuantitySection(event: EventItem): void {
    setText("unitPrice", `${formatPrice(event.ticket_price)} / ticket`);
    updateAvailabilityNote(event);
}

function updateAvailabilityNote(event: EventItem): void {
    const note = document.getElementById("availabilityNote");
    if (!note) return;

    if (event.available_tickets <= 0) {
        note.textContent = "This event is sold out.";
        note.classList.add("availability-note--low");
    } else if (event.available_tickets <= 20) {
        note.textContent = `Only ${event.available_tickets} tickets left — grab them fast.`;
        note.classList.add("availability-note--low");
    } else {
        note.textContent = `${event.available_tickets} tickets available.`;
        note.classList.remove("availability-note--low");
    }
}

function setText(id: string, value: string): void {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
}

/* ---------- Quantity stepper ---------- */
function getMaxAllowedQuantity(): number {
    if (!currentEvent) return MAX_QUANTITY;
    return Math.max(0, Math.min(MAX_QUANTITY, currentEvent.available_tickets));
}

function updateQuantityDisplay(): void {
    setText("qtyValue", String(quantity));

    const decreaseBtn = document.getElementById("qtyDecrease") as HTMLButtonElement | null;
    const increaseBtn = document.getElementById("qtyIncrease") as HTMLButtonElement | null;
    const max = getMaxAllowedQuantity();

    if (decreaseBtn) decreaseBtn.disabled = quantity <= 1;
    if (increaseBtn) increaseBtn.disabled = quantity >= max;

    updateSummary();
}

function initQuantityStepper(): void {
    document.getElementById("qtyDecrease")?.addEventListener("click", () => {
        if (quantity > 1) {
            quantity -= 1;
            updateQuantityDisplay();
        }
    });

    document.getElementById("qtyIncrease")?.addEventListener("click", () => {
        if (quantity < getMaxAllowedQuantity()) {
            quantity += 1;
            updateQuantityDisplay();
        }
    });
}

/* ---------- Order summary ---------- */
function updateSummary(): void {
    const unitPrice = currentEvent?.ticket_price ?? 0;
    const subtotal = unitPrice * quantity;
    const fee = Math.round(subtotal * SERVICE_FEE_RATE * 100) / 100;
    const total = subtotal + fee;

    setText("summaryQty", `x ${quantity}`);
    setText("summarySubtotal", formatPrice(subtotal));
    setText("summaryFee", formatPrice(fee));
    setText("summaryTotal", formatPrice(total));
}

/* ---------- Card number formatting ---------- */
function initCardNumberFormatting(): void {
    const input = document.getElementById("cardNumber") as HTMLInputElement | null;
    input?.addEventListener("input", () => {
        const digits = input.value.replace(/\D/g, "").slice(0, 16);
        input.value = digits.replace(/(\d{4})(?=\d)/g, "$1 ").trim();
    });
}

function initCardExpiryFormatting(): void {
    const input = document.getElementById("cardExpiry") as HTMLInputElement | null;
    input?.addEventListener("input", () => {
        const digits = input.value.replace(/\D/g, "").slice(0, 4);
        input.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
    });
}

function initCardCvcFormatting(): void {
    const input = document.getElementById("cardCvc") as HTMLInputElement | null;
    input?.addEventListener("input", () => {
        input.value = input.value.replace(/\D/g, "").slice(0, 4);
    });
}

/* ---------- Validation ---------- */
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

function getInputValue(id: string): string {
    const el = document.getElementById(id) as HTMLInputElement | null;
    return el?.value.trim() ?? "";
}

function isValidEmail(value: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isValidPhone(value: string): boolean {
    return /^\+\d{12}$/.test(value);
}

function isValidCardNumber(value: string): boolean {
    return value.replace(/\s/g, "").length >= 15;
}

function isValidExpiry(value: string): boolean {
    const match = /^(\d{2})\/(\d{2})$/.exec(value);
    if (!match) return false;
    const month = Number(match[1]);
    return month >= 1 && month <= 12;
}

function isValidCvc(value: string): boolean {
    return value.length === 3;
}

function validateBookingForm(): boolean {
    let isValid = true;

    const fullName = getInputValue("fullName");
    const email = getInputValue("email");
    const phone = getInputValue("phone");
    const cardNumber = getInputValue("cardNumber");
    const cardExpiry = getInputValue("cardExpiry");
    const cardCvc = getInputValue("cardCvc");
    const cardName = getInputValue("cardName");

    if (!fullName) {
        setFieldError("fullName", "fullNameError", "Full name is required");
        isValid = false;
    } else {
        clearFieldError("fullName", "fullNameError");
    }

    if (!email) {
        setFieldError("email", "emailError", "Email is required");
        isValid = false;
    } else if (!isValidEmail(email)) {
        setFieldError("email", "emailError", "Enter a valid email");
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

    if (!cardNumber) {
        setFieldError("cardNumber", "cardNumberError", "Card number is required");
        isValid = false;
    } else if (!isValidCardNumber(cardNumber)) {
        setFieldError("cardNumber", "cardNumberError", "Enter a valid card number");
        isValid = false;
    } else {
        clearFieldError("cardNumber", "cardNumberError");
    }

    if (!cardExpiry) {
        setFieldError("cardExpiry", "cardExpiryError", "Required");
        isValid = false;
    } else if (!isValidExpiry(cardExpiry)) {
        setFieldError("cardExpiry", "cardExpiryError", "Invalid date");
        isValid = false;
    } else {
        clearFieldError("cardExpiry", "cardExpiryError");
    }

    if (!cardCvc) {
        setFieldError("cardCvc", "cardCvcError", "Required");
        isValid = false;
    } else if (!isValidCvc(cardCvc)) {
        setFieldError("cardCvc", "cardCvcError", "Invalid CVC");
        isValid = false;
    } else {
        clearFieldError("cardCvc", "cardCvcError");
    }

    if (!cardName) {
        setFieldError("cardName", "cardNameError", "Name on card is required");
        isValid = false;
    } else {
        clearFieldError("cardName", "cardNameError");
    }

    return isValid;
}

/* ---------- Booking submission ---------- */
function generateBookingReference(): string {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let ref = "";
    for (let i = 0; i < 8; i += 1) {
        ref += chars[Math.floor(Math.random() * chars.length)];
    }
    return ref;
}

async function submitBooking(): Promise<void> {
    if (!currentEvent) {
        showToast("No event selected");
        return;
    }

    const id = await cookieStore.get('userId')

    const payload = {
        event_id: currentEvent.id,
        user_id: Number(id?.value),
        quantity,
        total_price: quantity * currentEvent.ticket_price

    };

    const response = await fetch(`${API_URL}/bookings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });

    if (!response.ok) {
        throw new Error(`Booking failed (${response.status})`);
    }
}

function initConfirmBooking(): void {
    const confirmBtn = document.getElementById("confirmBookingBtn") as HTMLButtonElement | null;
    const btnLabel = confirmBtn?.querySelector<HTMLSpanElement>(".btn-label");

    confirmBtn?.addEventListener("click", async () => {
        if (!validateBookingForm() || !confirmBtn) return;

        confirmBtn.disabled = true;
        if (btnLabel) btnLabel.textContent = "Processing...";

        try {
            await submitBooking();
            showConfirmation();
        } catch (err) {
            showToast(err instanceof Error ? err.message : "Booking failed. Please try again.");
        } finally {
            confirmBtn.disabled = false;
            if (btnLabel) btnLabel.textContent = "Confirm & Pay";
        }
    });
}

function showConfirmation(): void {
    setText("confirmationEmail", getInputValue("email"));
    setText("confirmationRef", generateBookingReference());
    document.getElementById("confirmationOverlay")?.classList.remove("hidden");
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
    }, 3000);
}

/* ---------- Init ---------- */
document.addEventListener("DOMContentLoaded", () => {
    initThemeToggle();
    initQuantityStepper();
    initCardNumberFormatting();
    initCardExpiryFormatting();
    initCardCvcFormatting();
    initConfirmBooking();
    void loadEvent();
});