import nodemailer from "nodemailer";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function isMailerConfigured(): boolean {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  return Boolean(user && pass);
}

export async function sendUvasOtpEmail(
  toEmail: string,
  code: string,
  studentName: string
): Promise<void> {
  if (!isMailerConfigured()) {
    throw new Error(
      "Email service is not configured. Missing SMTP_USER or SMTP_PASS."
    );
  }

  const smtpUser = process.env.SMTP_USER!.trim();
  const smtpPass = process.env.SMTP_PASS!.trim();

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  const safeName = escapeHtml(studentName.trim() || "UVAS Student");
  const safeCode = escapeHtml(code.trim());

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f8fafc; padding: 32px 16px; color: #0f172a;">
      <div style="max-width: 480px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
        <div style="background-color: #065f46; padding: 20px 24px; color: #ffffff;">
          <h1 style="margin: 0; font-size: 18px; font-weight: 700;">BorrowBox @ UVAS</h1>
          <p style="margin: 4px 0 0; font-size: 12px; color: #d1fae5;">Official Campus Student Verification</p>
        </div>
        <div style="padding: 24px;">
          <p style="margin: 0 0 12px; font-size: 14px;">Assalam-o-Alaikum <strong>${safeName}</strong>,</p>
          <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.5; color: #334155;">
            Use the 6-digit verification code below to verify your official <strong>@uvas.edu.pk</strong> student account on BorrowBox @ UVAS:
          </p>
          <div style="background-color: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 12px; padding: 16px; text-align: center; margin-bottom: 20px;">
            <span style="font-size: 28px; font-weight: 800; letter-spacing: 6px; color: #065f46;">${safeCode}</span>
          </div>
          <p style="margin: 0 0 8px; font-size: 13px; color: #475569;">
            <strong>Expires in 10 minutes.</strong> For your security, never share this verification code with anyone else.
          </p>
          <p style="margin: 16px 0 0; font-size: 12px; color: #64748b;">
            If you did not request this code, you can safely ignore this email.
          </p>
        </div>
      </div>
    </div>
  `;

  await transporter.sendMail({
    from: `"BorrowBox @ UVAS" <${smtpUser}>`,
    to: toEmail,
    subject: "Your BorrowBox @ UVAS Verification Code",
    html,
    text: `Assalam-o-Alaikum ${studentName}, your BorrowBox @ UVAS 6-digit verification code is ${code}. It expires in 10 minutes.`,
  });
}
