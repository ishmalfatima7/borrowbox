"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, Loader2, AlertCircle } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { loginSchema } from "@/lib/validations";

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const destination = searchParams.get("callbackUrl") || searchParams.get("next") ||
    searchParams.get("redirect") || "";
  const redirectPath = /^\/(?![\/\\])[^\\\s]*$/.test(destination) ? destination : "/dashboard";
  const path = redirectPath.split(/[?#]/)[0];
  const heading = !destination ? "Welcome Back to BorrowBox"
    : path === "/list-item" ? "Sign in to list an item"
    : path === "/dashboard" ? "Sign in to view your dashboard"
    : path === "/verify-email" ? "Sign in to verify your email"
    : path.endsWith("/edit") ? "Sign in to edit your listing"
    : path.startsWith("/items/") ? "Sign in to borrow this item"
    : "Sign in to BorrowBox";

  const [email, setEmail] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function fillDemo(account: "sara.student" | "ali.peer") {
    setError(null);
    setEmail(account + "@uvas.edu.pk");
    setPassword("Student123");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.errors[0]?.message ?? "Invalid login credentials.");
      return;
    }

    setLoading(true);
    try {
      const { data: signInData, error: authError } =
        await authClient.signIn.email({
          email: parsed.data.email.toLowerCase(),
          password: parsed.data.password,
        });

      if (authError) {
        setError(authError.message || "Invalid email or password.");
        return;
      }

      const signedUser = signInData?.user as
        | { role?: string }
        | undefined;
      let userRole = signedUser?.role;
      if (!userRole) {
        const sessionRes = await authClient.getSession();
        userRole = (sessionRes.data?.user as { role?: string } | undefined)
          ?.role;
      }

      if (userRole === "admin") {
        router.push("/admin");
      } else {
        router.push(redirectPath);
      }
      router.refresh();
    } catch {
      setError("Network error while signing in.");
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
            {heading}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Use your @uvas.edu.pk account.
          </p>
        </div>

        <div className="mt-4 flex flex-wrap justify-center gap-2 text-xs font-semibold">
          <button type="button" onClick={() => fillDemo("sara.student")}
            className="min-h-[44px] rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-emerald-900 hover:bg-emerald-100">
            Demo Student (Sara)
          </button>
          <button type="button" onClick={() => fillDemo("ali.peer")}
            className="min-h-[44px] rounded-lg border border-slate-200 px-3 text-slate-700 hover:bg-slate-50">
            Demo Peer (Ali)
          </button>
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
              htmlFor="login-email"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              UVAS Email Address
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@uvas.edu.pk"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Password
            </label>
            <div className="relative">
              <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="pr-16 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
              <button type="button" aria-pressed={showPassword}
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 px-4 text-xs font-bold text-emerald-800">
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Signing In...</span>
              </>
            ) : (
              <span>Sign In</span>
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-600">
          New to BorrowBox @ UVAS?{" "}
          <Link
            href="/signup"
            className="font-semibold text-emerald-700 hover:underline"
          >
            Create a @uvas.edu.pk account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-12 text-center text-sm text-slate-500">
          Loading sign in...
        </div>
      }
    >
      <LoginFormInner />
    </Suspense>
  );
}
