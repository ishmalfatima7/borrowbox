export interface KarachiDayOption {
  iso: string;
  dayShort: string;
  dayNum: string;
  monthShort: string;
}

const karachiIsoFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Karachi",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const karachiDayShortFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Karachi",
  weekday: "short",
});

const karachiDayNumFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Karachi",
  day: "numeric",
});

const karachiMonthShortFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Karachi",
  month: "short",
});

const karachiTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Karachi",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export function getKarachiToday(): string {
  return karachiIsoFormatter.format(new Date());
}

export function getNextKarachiDays(count = 21): KarachiDayOption[] {
  const safeCount = Math.max(1, Math.floor(count));
  const todayIso = getKarachiToday();
  const [year, month, day] = todayIso.split("-").map(Number);
  // Anchor at UTC noon so PKT (UTC+5) is 17:00 on the exact same calendar date
  const baseMs = Date.UTC(year, month - 1, day, 12, 0, 0);

  const days: KarachiDayOption[] = [];
  for (let i = 0; i < safeCount; i++) {
    const dt = new Date(baseMs + i * 24 * 60 * 60 * 1000);
    days.push({
      iso: karachiIsoFormatter.format(dt),
      dayShort: karachiDayShortFormatter.format(dt),
      dayNum: karachiDayNumFormatter.format(dt),
      monthShort: karachiMonthShortFormatter.format(dt),
    });
  }
  return days;
}

export function formatKarachiIso(date: Date | string): string {
  const parsed = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(parsed.getTime())) {
    return "";
  }
  const datePart = karachiIsoFormatter.format(parsed);
  const timePart = karachiTimeFormatter.format(parsed);
  return `${datePart} ${timePart} PKT`;
}
