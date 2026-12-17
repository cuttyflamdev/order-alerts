import crypto from "node:crypto";
import { CLIENT_SECRET, PORT } from "./config.js";
import express from "express";
import { sendAlert } from "./slack.js";
import { claimOrder, confirmOrder, releaseOrder } from "./store.js";

const app = express();

function isValidHmac(rawBody, headerValue) {
  if (!headerValue) return false;

  const expected = crypto
    .createHmac("sha256", CLIENT_SECRET)
    .update(rawBody)
    .digest();
  const received = Buffer.from(headerValue, "base64");

  return (
    expected.length === received.length &&
    crypto.timingSafeEqual(expected, received)
  );
}

async function processOrder(order) {
  if (!(await claimOrder(order.id))) {
    console.log(`Order ${order.name} already claimed, skipping`);
    return;
  }
  try {
    await sendAlert(
      `New order ${order.name}: ${order.total_price} ${order.currency}`,
    );
    await confirmOrder(order.id);
  } catch (error) {
    await releaseOrder(order.id);
    throw error;
  }
}

app.post("/webhooks", express.raw({ type: "*/*" }), (req, res) => {
  if (!isValidHmac(req.body, req.get("X-Shopify-Hmac-SHA256"))) {
    return res.status(401).send("Invalid signature");
  }
  const topic = req.get("X-Shopify-Topic");
  const webhookId = req.get("X-Shopify-Webhook-Id");
  const order = JSON.parse(req.body.toString("utf8"));

  console.log(
    `[${topic}] order ${order.name}, total ${order.total_price} ${order.currency} (webhook ${webhookId})`,
  );

  res.status(200).send("OK");

  processOrder(order).catch((error) => {
    console.error(`Failed to process order ${order.name}:`, error.message);
  });
});

app.listen(PORT, () => {
  console.log(`Listening on port ${PORT}`);
});
