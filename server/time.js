// Time-zone helpers without extra packages (uses Intl).

// Offset (minutes) of `tz` at the given UTC instant.
function offsetMinutes(tz, date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    }).formatToParts(date).map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return Math.round((asUtc - date.getTime()) / 60000);
}

// "2026-12-22", "19:00" in tz -> Date (UTC instant)
export function zonedToUtc(day, hhmm, tz) {
  const [y, m, d] = day.split("-").map(Number);
  const [H, M] = hhmm.split(":").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d, H, M));
  const off = offsetMinutes(tz, guess);
  return new Date(guess.getTime() - off * 60000);
}

// Local calendar day "YYYY-MM-DD" in tz for a UTC instant.
export function localDay(date, tz) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function fmtLocal(iso, tz) {
  if (!iso) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: tz, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h12",
  }).format(new Date(iso));
}
