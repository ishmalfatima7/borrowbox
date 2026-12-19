"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, Loader2, AlertCircle } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { UVAS_DEPARTMENTS } from "@/lib/constants";
import { signUpSchema } from "@/lib/validations";

export default function SignUpPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [rollNumber, setRollNumber] = useState("");
  const [department, setDepartment] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const parsed = signUpSchema.safeParse({
      name,
      email,
      rollNumber,
      department,
      password,
    });

    if (!parsed.success) {
      setFieldErrors(
        parsed.error.flatten().fieldErrors as Record<string, string[]>
      );
      setError(
        parsed.error.errors[0]?.message ?? "Please review your registration details."
      );
      return;
    }

    setLoading(true);
    try {
      const signUpRes = await authClient.signUp.email({
        email: parsed.data.email.toLowerCase(),
        password: parsed.data.password,
        name: parsed.data.name,
        rollNumber: parsed.data.rollNumber,
        department: parsed.data.department,
      } as Parameters<typeof authClient.signUp.email>[0] & {
        rollNumber: string;
        department: string;
      });

      if (signUpRes.error) {
        setError(
          signUpRes.error.message ||
            "Could not register. Only official @uvas.edu.pk university student emails are allowed."
        );
        return;
      }

      const sent = await fetch("/api/auth/otp/send", { method: "POST" }).catch(() => null);
      router.replace(sent?.ok ? "/verify-email" : "/verify-email?delivery=failed");
      router.refresh();
    } catch {
      setError("Network error during registration.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="text-center">
          <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900">
            UVAS Student Sign Up
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Restricted strictly to official{" "}
            <strong className="text-emerald-700">@uvas.edu.pk</strong> emails.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="signup-name"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Full Name
            </label>
            <input
              id="signup-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ali Hassan"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.name[0]}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="signup-email"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              UVAS Email (@uvas.edu.pk)
            </label>
            <input
              id="signup-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="2024bbae035@uvas.edu.pk"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            {fieldErrors.email && (
              <p className="mt-1 text-xs text-rose-600">
                {fieldErrors.email[0]}
              </p>
            )}
          </div>

          <div className="grid gap-3">
            <div>
              <label
                htmlFor="signup-roll-number"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Roll Number
              </label>
              <input
                id="signup-roll-number"
                name="rollNumber"
                type="text"
                autoComplete="off"
                required
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="2024-BBAE-035"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
              <p className="mt-1 text-xs text-slate-500">e.g. 2024-BBAE-035</p>
              {fieldErrors.rollNumber && (
                <p className="mt-1 text-xs text-rose-600">
                  {fieldErrors.rollNumber[0]}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="signup-department"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Department
              </label>
              <select
                id="signup-department"
                name="department"
                required
                autoComplete="off"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              >
                <option value="" disabled>Select your UVAS department</option>
                {UVAS_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="signup-password"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Password
            </label>
            <div className="relative">
              <input
              id="signup-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="pr-16 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
              <button type="button" aria-pressed={showPassword}
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 px-4 text-xs font-bold text-emerald-800">
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">Use at least 8 characters. Mix letters, numbers and symbols.</p>
            {fieldErrors.password && (
              <p className="mt-1 text-xs text-rose-600">
                {fieldErrors.password[0]}
              </p>
            )}
          </div>

          <label className="flex items-start gap-2 text-xs text-slate-700">
            <input type="checkbox" required name="rulesAccepted" className="accent-emerald-700" />
            <span>I agree to <Link className="font-semibold text-emerald-800 underline" href="/policy" target="_blank">BorrowBox Campus &amp; Deposit Rules</Link></span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Creating Account...</span>
              </>
            ) : (
              <span>Create UVAS Account</span>
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-600">
          Already have a UVAS account?{" "}
          <Link
            href="/login"
            className="font-semibold text-emerald-700 hover:underline"
          >
            Sign in here
          </Link>
        </p>
      </div>
    </div>
  );
}
