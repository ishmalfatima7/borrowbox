"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { cancellationDeadline, DAY_MS, deadlineLabel } from "@/lib/booking";
import { formatKarachiIso } from "@/lib/date";

export function Contact({ email }: { email: string | null }) {
  const [label, setLabel] = useState("Copy");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  if (!email) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <a className="break-all text-emerald-800 hover:underline" href={"mailto:" + email}>{email}</a>
      <button type="button" className={`inline-flex min-w-20 items-center justify-center gap-1 rounded-lg border px-2 py-1.5 font-semibold ${
        label === "Copied ✓" ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "hover:bg-slate-50"
      }`}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(email);
            setLabel("Copied ✓");
          } catch {
            setLabel("Select the email to copy");
          }
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setLabel("Copy"), 2000);
        }}>
        {label === "Copy" && <Copy size={13} />} <span aria-live="polite">{label}</span>
      </button>
    </div>
  );
}

const stages = ["requested", "approved", "active", "returned"];
export function BookingProgress({ status }: { status: string }) {
  const current = stages.indexOf(status);
  if (current < 0) return null;
  return (
    <ol aria-label="Rental progress" className="grid w-full max-w-md grid-cols-4 py-2">
      {stages.map((stage, i) => (
        <li key={stage} aria-current={i === current ? "step" : undefined}
          className={`group relative grid justify-items-center gap-2 transition-colors hover:text-emerald-800 text-[10px] capitalize sm:text-xs ${i === current
            ? "font-bold text-emerald-900" : i < current ? "font-medium text-emerald-700" : "text-slate-500"}`}>
          {i > 0 && <span className={`absolute right-1/2 top-3 h-0.5 w-full ${i <= current ? "bg-emerald-600" : "bg-slate-200"}`} />}
          <span className={`relative grid h-6 w-6 place-items-center rounded-full transition motion-safe:group-hover:scale-105 motion-safe:group-active:scale-[0.98] ${i < current
            ? "bg-emerald-700 text-white" : i === current ? "bg-white ring-2 ring-emerald-700 ring-offset-2" : "bg-slate-100"}`}>
            {i < current ? <Check size={14} aria-label="Completed" /> : i + 1}
          </span>
          {stage}
        </li>
      ))}
    </ol>
  );
}

export function RentalActions({ status, startDate, reported, busy, onAction }: {
  status: string; startDate: string; reported: number | null; busy: boolean;
  onAction: (action: string) => void;
}) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const button = "rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50";
  if (status === "active") {
    const ready = reported !== null && now !== null && now >= reported + DAY_MS;
    return (
      <div className="space-y-2 text-xs text-slate-600">
        <p>{reported ? "Handback reported " + formatKarachiIso(new Date(reported)) + ". Allow 24 hours for inspection."
          : "Report your return to start the 24-hour inspection."}</p>
        {!reported || ready ? (
          <button type="button" className={button} disabled={busy}
            onClick={() => onAction(ready ? "escalate-return" : "report-return")}>
            {ready ? "Escalate to Admin review" : "I returned the item"}
          </button>
        ) : null}
      </div>
    );
  }
  if (status !== "requested" && status !== "approved") return null;
  const late = status === "approved" && now !== null && now > cancellationDeadline(startDate);
  const note = late ? "Less than 24 hours until pickup. Contact the owner for agreement."
    : status === "approved" ? "Free cancellation until " + deadlineLabel(startDate) + " (noon pickup)."
    : "Free cancellation while pending.";
  return (
    <div className="space-y-1 text-xs text-slate-600">
      <button type="button" disabled={busy || late || (status === "approved" && now === null)}
        title={note} className={button} onClick={() => onAction("cancel")}>Cancel Booking</button>
      <p>{note}</p>
    </div>
  );
}
