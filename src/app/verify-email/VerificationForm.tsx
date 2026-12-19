"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MailCheck } from "lucide-react";

export function VerificationForm({ email, sent, cooldown, initialError }: {
  email: string; sent: boolean; cooldown: number; initialError: string;
}) {
  const router = useRouter();
  const [seconds, setSeconds] = useState(cooldown);
  const [delivered, setDelivered] = useState(sent);
  const [code, setCode] = useState("");
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  async function submit(action: "verify" | "send") {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/otp/" + action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: action === "verify" ? JSON.stringify({ code }) : undefined,
      });
      const data = await response.json();
      if (!response.ok) {
        if (action === "send" && response.status === 429) setSeconds(60);
        setError(data.error || "Please try again.");
      } else if (data.verified) {
        router.replace("/dashboard");
        router.refresh();
      } else {
        setDelivered(true);
        setSeconds(60);
        setCode("");
      }
    } catch {
      setError("Connection failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <form onSubmit={event => { event.preventDefault(); submit("verify"); }}
        className="space-y-5 rounded-3xl border bg-white p-7 text-center shadow-sm">
        <MailCheck className="mx-auto h-10 w-10 text-emerald-700" />
        <h1 className="text-2xl font-extrabold">Verify your UVAS email</h1>
        <p aria-live="polite" className="text-sm text-slate-600">
          {delivered ? "We sent a six-digit code to" : "Request a six-digit code for"}
          <strong className="block break-all text-slate-900">{email}</strong>
          Each code expires in 10 minutes.
        </p>
        <input aria-label="Six-digit verification code" inputMode="numeric" autoComplete="one-time-code"
          required maxLength={6} pattern="[0-9]{6}" placeholder="------" value={code}
          onChange={e => setCode(e.target.value.replace(/\D/g, ""))}
          className="w-full rounded-xl border border-slate-300 py-3 pl-3 text-center font-mono text-2xl tracking-[0.45em] focus:outline-emerald-700" />
        {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
        <button type="submit" disabled={busy || code.length !== 6}
          className="w-full rounded-xl bg-emerald-700 py-3 font-semibold text-white disabled:opacity-50">
          Verify email
        </button>
        <button type="button" disabled={busy || seconds > 0} onClick={() => submit("send")}
          className="text-sm font-semibold text-emerald-800 disabled:text-slate-500">
          Resend verification code{seconds > 0 && " (" + seconds + "s)"}
        </button>
      </form>
    </div>
  );
}
