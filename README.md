# BorrowBox @ UVAS

Borrow equipment from fellow students at the University of Veterinary and Animal Sciences, Lahore. Discover gear, reserve dates and arrange a handover on campus.

[Live deployment](https://borrowbox-jade.vercel.app) · [Explore listings](https://borrowbox-jade.vercel.app/explore) · [Campus policies](https://borrowbox-jade.vercel.app/policy)

## How the campus marketplace works

Students set a daily rental rate, a refundable security deposit and a campus pickup point. The renter chooses dates and a payment method. After approval, the renter shares a four-digit Meetup PIN in person. The owner enters it to record payment, hold the deposit and start the rental.

| Rental economics | How BorrowBox records it |
| --- | --- |
| Renter fee | 0%. The renter pays the rental subtotal plus the refundable deposit. |
| Owner commission | 12% of the rental subtotal. Deposits are excluded. |
| Owner payout | 88% of the rental subtotal, recognized on return. |
| Security deposit | Tracked separately and released after safe inspection. A disputed deposit stays on hold for review. |

For a two-day rental at PKR 1,500 per day, the rental subtotal is PKR 3,000. The owner earns PKR 2,640 and the platform earns PKR 360 once the item is returned.

**Simulated ledger.** Cash on Handover, Easypaisa, JazzCash and Raast / Bank Transfer are demonstration payment methods. No real money moves.

**Five verified pickup points** are available on campus.

- UVAS Business School Block
- Central Library
- Main Cafeteria
- Main Auditorium
- Main Gate (Outfall Road)

## Key features

| Area | Capabilities |
| --- | --- |
| University accounts | Restricted `@uvas.edu.pk` signup, six-digit email verification and a separate six-digit password reset flow. |
| Student profiles | Optional photo, searchable faculty groups, department, degree program and student card roll number. |
| Marketplace | Search and filter listings, inspect availability, review the price breakdown and request a booking. Peer reviews identify the owner's or renter's role. |
| Student dashboard | **Incoming Bookings**, **My Rentals** and **My Listings**. Manage approvals, campus handovers, returns, reviews and listing availability. |
| Cancellation and returns | Pending requests can be cancelled freely. Approved rentals use a 24-hour cutoff before noon PKT on the pickup date. Renters can escalate an unconfirmed handback after 24 hours. |
| Admin supervision | Isolated `/admin` console with Recharts analytics, operational bookings, payment records, reasoned moderation, dispute resolution and a permanent Admin Activity Audit Log. |

### Accounting and reports

Approved and active bookings contribute pending commission. Only returned bookings contribute earned commission. The five audited reports on the Exports tab cover filtered bookings, monthly financial summaries, user accounts, listings and the admin audit log. The Payments tab also supports a filtered ledger download.

Each export records the administrator, timestamp in Pakistan time, report name and row count. Monthly CSVs label the simulated ledger and preserve numeric PKR amounts for spreadsheet formulas. User account exports contain personal information and should be handled privately.

## Technology

| Layer | Tools |
| --- | --- |
| Application | Next.js App Router, React, TypeScript, Tailwind CSS |
| Authentication and delivery | Better Auth, Nodemailer, Gmail SMTP |
| Data and validation | Neon PostgreSQL, Drizzle ORM, Zod |
| Media and analytics | Sharp, Recharts |
| Deployment | Vercel |

## Local development

Use Node.js 22 LTS or newer, npm and an isolated Neon development database.

1. Install the locked dependencies with `npm ci`.
2. Configure the server variables below in a private local `.env` file. The app, Drizzle configuration and seed script use these values.
3. Run `npx drizzle-kit push` and review the proposed schema changes before applying them.
4. Optionally run `npm run db:seed` on a dedicated demo database. It resets the three handover accounts and their sessions, restores two listings, two bookings and two reviews, and removes known test records. It expects exactly that dataset.
5. Start the application with `npm run dev -- --hostname 127.0.0.1` and open [localhost:3000](http://localhost:3000).

### Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Neon PostgreSQL connection string for the application and Drizzle. |
| `BETTER_AUTH_SECRET` | Yes | Unique high-entropy server secret for authentication and code digests. Use a different value in each environment. |
| `BETTER_AUTH_URL` | Yes | Application origin. Use `http://localhost:3000` locally and the deployed HTTPS origin on Vercel. |
| `SMTP_USER` | Live email | Gmail sender address. |
| `SMTP_APP_PASSWORD` | Live email | Google App Password for that sender. Formatting spaces are removed automatically. |
| `SMTP_FROM` | Optional | Sender label and address. Defaults to BorrowBox @ UVAS with the configured Gmail address. |

### Gmail and Vercel

Enable 2-Step Verification on the sender account. Follow [Google's App Password instructions](https://support.google.com/accounts/answer/185833?hl=en) to create a 16-character App Password for BorrowBox. Some managed accounts restrict this feature. Store the generated value only in the server environment.

Set both SMTP variables in the relevant Vercel environment and redeploy. Nodemailer connects to `smtp.gmail.com` using TLS on port 465. Signup and recovery messages include plain text and HTML. Codes expire after 15 minutes.

**Local demo mode** is for isolated test data only. Without SMTP, local student verification and recovery show a demo code on screen. Bind the server to loopback and use a separate development database. Demo codes do not authenticate mailbox ownership. The helper is disabled on Vercel, for admin accounts and whenever SMTP is configured. A delivery failure never switches live email to a displayed code.

## Security and privacy

- Public listings and reviews use masked names such as Sara T. and Ali H. A student who adds a profile photo makes it public.
- Guests and students receive HTTP 404 for the admin console and its protected APIs. Server-side checks enforce role and booking permissions.
- Codes are purpose-specific, stored as keyed digests and consumed once. Resends and verification attempts are limited. A successful password reset revokes existing sessions.
- Client bundles and this README contain no hardcoded sign-in credentials. Keep server secrets out of version control and client-exposed variables.
- Profile photos are validated, cropped and re-encoded to a 256 × 256 WebP image. Moderation and CSV exports leave an audit trail.

## Quality checks

```sh
npx tsc --noEmit
npm run lint
npm run build
npm run start -- --hostname 127.0.0.1
```

Use a temporary student account to exercise verification, password recovery and profile editing. Confirm that a previous session is invalid after recovery and that public listings still mask student names.
