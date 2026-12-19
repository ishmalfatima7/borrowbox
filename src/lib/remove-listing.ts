import { db } from "@/db";

// Match the approval transaction's listing lock. Recheck after the lock is
// acquired so an approval cannot race a cascading deletion.
export async function removeListing(id: string, actorId: string, adminReason: string | null) {
  const sql = db.$client;
  const [, result] = await sql.transaction([
    sql`SELECT id FROM items WHERE id = ${id} FOR UPDATE`,
    sql`WITH removed AS (
      DELETE FROM items
      WHERE id = ${id} AND (${adminReason !== null} OR owner_id = ${actorId})
        AND NOT EXISTS (
          SELECT 1 FROM bookings WHERE item_id = ${id}
            AND (status IN ('approved', 'active') OR (status = 'disputed' AND deposit_status = 'held'))
        )
      RETURNING id, title
    ), logged AS (
      INSERT INTO admin_audit_logs (id, admin_id, action, target_type, target_id, details)
      SELECT ${crypto.randomUUID()}, ${actorId}, 'DELETE_ITEM', 'item', id, title || ' — ' || ${adminReason}::text
      FROM removed WHERE ${adminReason !== null}
    ) SELECT id FROM removed`,
  ]);
  return result.length > 0;
}
