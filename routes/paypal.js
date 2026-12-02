const express = require("express");
const router = express.Router();

const PAYPAL_BASE =
  process.env.PAYPAL_MODE === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";

async function getPayPalAccessToken() {
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_CLIENT_SECRET;
  if (!clientId || !secret) {
    throw new Error("PAYPAL_CLIENT_ID or PAYPAL_CLIENT_SECRET missing");
  }

  const auth = Buffer.from(`${clientId}:${secret}`).toString("base64");
  const res = await fetch(`${PAYPAL_BASE}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`PayPal token error: ${res.status} ${errText}`);
  }
  const data = await res.json();
  return data.access_token;
}

// Create PayPal Order
router.post("/create-order", async (req, res) => {
  try {
    const { amount = "10.00", currency = "USD", note = "Order" } = req.body || {};
    const accessToken = await getPayPalAccessToken();

    const response = await fetch(`${PAYPAL_BASE}/v2/checkout/orders`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [
          {
            amount: {
              currency_code: currency,
              value: String(amount),
            },
            description: note,
          },
        ],
      }),
    });

    const order = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({ ok: false, error: order });
    }
    return res.json({ ok: true, id: order.id, order });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message });
  }
});

// Capture PayPal Order + Alert message
router.post("/capture-order/:orderId", async (req, res) => {
  try {
    const { orderId } = req.params;
    const accessToken = await getPayPalAccessToken();

    const response = await fetch(
      `${PAYPAL_BASE}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    const captured = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({ ok: false, error: captured });
    }

    return res.json({
      ok: true,
      status: captured.status,
      alertMessage: `PayPal Payment ${captured.status} (Order: ${orderId})`,
      data: captured,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: err.message });
  }
});

module.exports = router;
