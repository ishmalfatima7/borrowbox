import { formatKarachiIso } from "./date";

export function bookingRef(id: string) {
  const demo = /^booking-uvas-(\d+)$/i.exec(id);
  if (demo) return "DEMO-UVAS-" + demo[1];
  // Keep the full entropy of generated UUIDs in a more compact representation.
  const hex = id.replaceAll("-", "");
  return /^[a-f0-9]{32}$/i.test(hex) ? "BB-" + BigInt("0x" + hex).toString(36).toUpperCase() : id;
}

export function formatDay(iso: string, year = true) {
  return new Date(iso + "T12:00:00+05:00").toLocaleDateString("en-GB", {
    timeZone: "Asia/Karachi", day: "numeric", month: "short", year: year ? "numeric" : undefined,
  });
}

export function bookedRange(start: string, end: string) {
  if (start === end) return formatDay(start);
  return formatDay(start, start.slice(0, 4) !== end.slice(0, 4)) + " – " + formatDay(end);
}

export const DAY_MS = 86_400_000;

// Listings have date-only pickup slots. Use noon PKT consistently on both sides.
export function cancellationDeadline(start: string) {
  return Date.parse(start + "T12:00:00+05:00") - DAY_MS;
}

export function deadlineLabel(start: string) {
  const [day, time] = formatKarachiIso(new Date(cancellationDeadline(start))).split(" ");
  return `${formatDay(day)}, ${time} PKT`;
}

export function depositLabel(b: { status: string; depositStatus: string; paymentMethod: string }) {
  if (b.status === "disputed" && b.depositStatus === "held") return "Disputed";
  if (b.status === "approved" && b.depositStatus === "unpaid" &&
      b.paymentMethod === "Cash on Campus Handover") return "Due at Handover";
  return b.depositStatus.charAt(0).toUpperCase() + b.depositStatus.slice(1);
}

export function blocksRemoval(b: { status: string; depositStatus: string }) {
  return b.status === "approved" || b.status === "active" ||
    (b.status === "disputed" && b.depositStatus === "held");
}
