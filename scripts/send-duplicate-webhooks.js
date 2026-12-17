import crypto from "node:crypto";
import { CLIENT_SECRET } from "../src/config.js";

const orderId = process.argv[2] || String(Date.now());
const copies = Number(process.argv[3]) || 2;
const url = process.env.WEBHOOK_URL || "http://localhost:3000/webhooks";

const body = JSON.stringify({
  id: Number(orderId),
  name: `#${orderId}`,
  total_price: "42.00",
  currency: "USD",
});

const hmac = crypto
  .createHmac("sha256", CLIENT_SECRET)
  .update(body)
  .digest("base64");

const send = () =>
  fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Hmac-SHA256": hmac,
      "X-Shopify-Topic": "orders/create",
      "X-Shopify-Webhook-Id": "duplicate-test",
    },
    body,
  }).then((res) => res.status);

const statuses = await Promise.all(Array.from({ length: copies }, send));
console.log(`Order ${orderId}: sent ${copies} at once, statuses`, statuses);
