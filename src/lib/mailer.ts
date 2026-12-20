import nodemailer from "nodemailer";

export type OtpPurpose = "verify" | "reset";

function smtpCredentials() {
  return {
    user: process.env.SMTP_USER?.trim() ?? "",
    pass: process.env.SMTP_APP_PASSWORD?.replace(/\s/g, "") ?? "",
  };
}

export function isSmtpConfigured(): boolean {
  const { user, pass } = smtpCredentials();
  return Boolean(user && pass);
}

// Never fall back to displaying codes on Vercel, public hosts or delivery failures.
export function localDemo(request: Request) {
  if (process.env.VERCEL || isSmtpConfigured()) return false;
  const local = (host: string) => ["localhost", "127.0.0.1", "[::1]"].includes(host);
  try {
    const base = new URL(process.env.BETTER_AUTH_URL || "http://localhost:3000");
    const host = new URL("http://" + request.headers.get("host"));
    return local(base.hostname) && local(host.hostname) && local(new URL(request.url).hostname)
      && !request.headers.has("forwarded") && !request.headers.has("x-vercel-id");
  } catch {
    return false;
  }
}

export async function sendOtpEmail({ to, code, purpose }: {
  to: string; code: string; purpose: OtpPurpose;
}) {
  if (!isSmtpConfigured()) return;
  if (!/^\d{6}$/.test(code)) throw new Error("Invalid code format");
  const auth = smtpCredentials();
  const transport = nodemailer.createTransport({
    host: "smtp.gmail.com", port: 465, secure: true, auth,
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
  });
  const action = purpose === "verify" ? "Verify your UVAS email" : "Reset your password";
  await transport.sendMail({
    from: process.env.SMTP_FROM?.trim() || { name: "BorrowBox @ UVAS", address: auth.user },
    to, subject: action + " · BorrowBox @ UVAS",
    text: `BorrowBox @ UVAS\n${action}\n\nYour code is ${code}. It expires in 15 minutes.\nNever share this code. If you did not request it, ignore this email.`,
    html: `<div style="background:#f1f5f9;padding:28px 12px;font-family:Arial,sans-serif;color:#0f172a">
      <div style="max-width:460px;margin:auto;background:white;border-radius:18px;padding:28px">
        <strong style="color:#047857">BorrowBox @ UVAS</strong>
        <h1 style="font-size:22px">${action}</h1>
        <p>Enter this six-digit code in BorrowBox.</p>
        <div style="padding:18px;text-align:center;background:#ecfdf5;border-radius:12px;font-size:30px;letter-spacing:6px;color:#065f46;font-weight:bold">${code}</div>
        <p>Expires in <strong>15 minutes</strong>. Never share this code.</p>
        <p style="color:#475569;font-size:13px">If you did not request this code, you can ignore this email.</p>
      </div></div>`,
  });
}
