import { sql } from "drizzle-orm";
import { db } from "@/db";
import { verification } from "@/db/schema";

// Shared across server instances. One counter per challenge, with an atomic
// increment and a fresh window after ten minutes.
export async function allowCodeAttempt(key: string) {
  const id = "attempts:" + key;
  const result = await db.execute(sql`
    INSERT INTO ${verification} (id, identifier, value, expires_at)
    VALUES (${id}, ${id}, '1', now() + interval '10 minutes')
    ON CONFLICT (id) DO UPDATE SET
      value = CASE WHEN verification.expires_at <= now() THEN '1'
                   ELSE (verification.value::int + 1)::text END,
      expires_at = CASE WHEN verification.expires_at <= now() THEN excluded.expires_at
                        ELSE verification.expires_at END
    WHERE verification.expires_at <= now() OR verification.value::int < 5
    RETURNING id
  `);
  return result.rows.length > 0;
}
