// Pickup scheduling rules. All dates are "YYYY-MM-DD" strings in the bakery's
// time zone; `now` is always passed in so the rules are testable.

export const ORDERING = {
  timeZone: "America/New_York",
  // Pickup hours per weekday (0 = Sunday … 6 = Saturday): [first hour, closing hour].
  // One-hour windows start every hour from the first hour until closing.
  pickupHours: {
    0: [8, 17],
    1: null, // closed Mondays
    2: [8, 17],
    3: [8, 17],
    4: [8, 17],
    5: [8, 17],
    6: [8, 17],
  },
  // Orders for tomorrow close at 6 pm today.
  cutoffHour: 18,
  maxDaysAhead: 14,
  // The "manage your order" link stops working this many days after pickup.
  manageLinkDaysAfterPickup: 7,
};

const partsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: ORDERING.timeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

// Local date and hour at the bakery for an instant.
export function bakeryNow(now) {
  const parts = Object.fromEntries(partsFormatter.formatToParts(now).map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}

const toUtcDate = (date) => new Date(`${date}T00:00:00Z`);

export function addDays(date, days) {
  const d = toUtcDate(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const weekday = (date) => toUtcDate(date).getUTCDay();

export function isValidDateString(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = toUtcDate(value);
  // Month 13, day 32 etc. give an invalid Date; Feb 30 rolls over to March.
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function pickupWindows(date) {
  const hours = ORDERING.pickupHours[weekday(date)];
  if (!hours) return [];
  const [first, closing] = hours;
  return Array.from({ length: closing - first }, (_, i) => first + i);
}

// Tomorrow before the cutoff, otherwise the day after.
export function earliestPickupDate(now) {
  const local = bakeryNow(now);
  return addDays(local.date, local.hour < ORDERING.cutoffHour ? 1 : 2);
}

export const latestPickupDate = (now) => addDays(bakeryNow(now).date, ORDERING.maxDaysAhead);

export function pickupOptions(now) {
  const options = [];
  const last = latestPickupDate(now);
  for (let date = earliestPickupDate(now); date <= last; date = addDays(date, 1)) {
    const hours = pickupWindows(date);
    if (hours.length > 0) {
      options.push({
        date,
        label: formatPickupDate(date),
        windows: hours.map((hour) => ({ hour, label: formatWindow(hour) })),
      });
    }
  }
  return options;
}

// Returns field errors ({ pickupDate } / { pickupHour }) or null when valid.
export function validatePickup(date, hour, now) {
  if (!isValidDateString(date)) return { pickupDate: "Choose a pickup date" };
  if (date < earliestPickupDate(now)) {
    return {
      pickupDate: `Orders need at least one day's notice (order by ${formatHour(ORDERING.cutoffHour)} for next-day pickup)`,
    };
  }
  if (date > latestPickupDate(now)) {
    return { pickupDate: `Orders can be placed up to ${ORDERING.maxDaysAhead} days ahead` };
  }
  const hours = pickupWindows(date);
  if (hours.length === 0) return { pickupDate: "We're closed for pickup that day" };
  if (!hours.includes(hour)) return { pickupHour: "Choose one of the available pickup times" };
  return null;
}

// Customers can cancel until the same cutoff that applies to new orders.
export const isBeforeCutoff = (pickupDate, now) => pickupDate >= earliestPickupDate(now);

export const isManageLinkValid = (pickupDate, now) =>
  bakeryNow(now).date <= addDays(pickupDate, ORDERING.manageLinkDaysAfterPickup);

export function formatHour(hour) {
  const suffix = hour < 12 || hour === 24 ? "AM" : "PM";
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h} ${suffix}`;
}

export const formatWindow = (hour) => `${formatHour(hour)} – ${formatHour(hour + 1)}`;

const dateLabelFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  weekday: "long",
  month: "long",
  day: "numeric",
});

export const formatPickupDate = (date) => dateLabelFormatter.format(toUtcDate(date));

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// Human-readable pickup hours, e.g.
// { open: "Tuesday–Sunday, 8 AM – 5 PM", closed: "Closed Mondays" }
export function describePickupHours() {
  const groups = [];
  for (const day of [1, 2, 3, 4, 5, 6, 0]) {
    const hours = ORDERING.pickupHours[day];
    const key = hours ? hours.join("-") : "closed";
    const last = groups.at(-1);
    if (last?.key === key) last.days.push(day);
    else groups.push({ key, hours, days: [day] });
  }
  const dayRange = (days) =>
    days.length > 2
      ? `${DAY_NAMES[days[0]]}–${DAY_NAMES[days.at(-1)]}`
      : days.map((d) => DAY_NAMES[d]).join(" and ");
  const open = groups
    .filter((g) => g.hours)
    .map((g) => `${dayRange(g.days)}, ${formatHour(g.hours[0])} – ${formatHour(g.hours[1])}`)
    .join("; ");
  const closedDays = groups.filter((g) => !g.hours).flatMap((g) => g.days);
  const closed = closedDays.length ? `Closed ${closedDays.map((d) => `${DAY_NAMES[d]}s`).join(" and ")}` : "";
  return { open, closed };
}
