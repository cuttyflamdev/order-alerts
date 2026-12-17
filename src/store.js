import { pool } from "./db.js";

export async function hasAlerted(orderId) {
  const { rowCount } = await pool.query(
    "select 1 from alerted_orders where order_id = $1 and status = 'sent'",
    [String(orderId)],
  );
  return rowCount > 0;
}

export async function claimOrder(orderId) {
  const { rowCount } = await pool.query(
    `insert into alerted_orders (order_id, status, claimed_at)
     values ($1, 'claimed', now())
     on conflict (order_id) do update
       set status = 'claimed', claimed_at = now()
       where alerted_orders.status = 'claimed'
         and alerted_orders.claimed_at < now() - interval '5 minutes'`,
    [String(orderId)],
  );
  return rowCount === 1;
}

export async function confirmOrder(orderId) {
  await pool.query(
    `update alerted_orders set status = 'sent' where order_id = $1`,
    [String(orderId)],
  );
}

export async function releaseOrder(orderId) {
  await pool.query("delete from alerted_orders where order_id = $1", [
    String(orderId),
  ]);
}
