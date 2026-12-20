"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { KeyRound, MailCheck } from "lucide-react";
import { uvasEmailSchema } from "@/lib/validations";

const input = "mt-1.5 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-normal text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20";
const link = "font-semibold text-emerald-800 hover:underline disabled:text-slate-400";

export default function ForgotPassword() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [demoCode, setDemoCode] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const requested = Boolean(message);
  const Icon = requested ? MailCheck : KeyRound;

  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  async function submit(reset: boolean) {
    if (busy) return;
    setError("");
    const address = uvasEmailSchema.safeParse(email);
    if (!address.success) return setError(address.error.issues[0].message);
    if (reset && password !== confirm) return setError("The passwords do not match.");
    setBusy(true);
    try {
      const response = await fetch("/api/auth/forgot-password/" + (reset ? "reset" : "request"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: address.data, ...(reset ? { code, newPassword: password } : {}) }),
      });
      const data = await response.json();
      if (!response.ok) return setError(data.error || "Please try again.");
      if (reset) {
        router.replace("/login?reset=1");
        return;
      }
      setMessage(data.message);
      setDemoCode(data.demoCode || "");
      setCode("");
      setSeconds(60);
    } catch {
      setError("Unable to connect. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
        <div className="text-center">
          <Icon className="mx-auto mb-3 h-11 w-11 rounded-xl bg-emerald-50 p-2.5 text-emerald-700" />
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">Step {requested ? 2 : 1} of 2</p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight">{requested ? "Choose a new password" : "Forgot your password?"}</h1>
          <p role="status" className="mt-2 text-sm leading-relaxed text-slate-600">
            {message || "Enter your UVAS email to receive a six-digit reset code."}
          </p>
        </div>
        <form onSubmit={event => { event.preventDefault(); void submit(requested); }}
          className="mt-6 space-y-4 text-xs font-semibold text-slate-700">
          {!requested ? (
            <label className="block">UVAS Email Address
              <input autoComplete="email" className={input} type="email" placeholder="name@uvas.edu.pk"
                required value={email} onChange={e => setEmail(e.target.value)} />
            </label>
          ) : (
            <>
              <div className="flex flex-wrap justify-between gap-2">
                <span className="break-all">{email}</span>
                <button className={link} type="button" disabled={busy} onClick={() => {
                  setMessage(""); setError(""); setDemoCode(""); setPassword(""); setConfirm(""); setCode("");
                }}>Change email</button>
              </div>
              {demoCode && <p className="rounded-xl bg-amber-50 p-3 text-center text-sm text-amber-900">
                Local demo code <strong className="font-mono tracking-widest">{demoCode}</strong>
              </p>}
              <label className="block">6-digit code · Expires in 15 minutes
                <input className={input + " text-center font-mono tracking-[0.4em]"} autoComplete="one-time-code"
                  inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code}
                  onChange={e => setCode(e.target.value.replace(/\D/g, ""))} />
              </label>
              <label className="block">New Password
                <input type="password" autoComplete="new-password" className={input} placeholder="At least 8 characters"
                  required minLength={8} maxLength={100} value={password} onChange={e => setPassword(e.target.value)} />
              </label>
              <label className="block">Confirm Password
                <input type="password" autoComplete="new-password" className={input}
                  required minLength={8} maxLength={100} value={confirm} onChange={e => setConfirm(e.target.value)} />
              </label>
            </>
          )}
          {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-rose-800">{error}</p>}
          <button disabled={busy} className="w-full rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
            {busy ? "Please wait…" : requested ? "Update Password" : "Send 6-Digit Code"}
          </button>
          <div className="flex flex-wrap justify-between gap-3">
            <Link className={link} href="/login">Back to sign in</Link>
            {requested && <button type="button" className={link} disabled={busy || seconds > 0} onClick={() => submit(false)}>
              Resend Code{seconds > 0 && " (" + seconds + "s)"}
            </button>}
          </div>
        </form>
      </div>
    </div>
  );
}
