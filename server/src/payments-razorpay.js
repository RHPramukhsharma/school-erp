// Razorpay orders and webhooks. Receipts are written only from a webhook whose signature checks out.
import {createHmac, timingSafeEqual} from 'node:crypto';
export function razorpay({keyId, keySecret, webhookSecret}) {
  return {
    keyId,
    async createOrder({amountPaise, receipt}) {
      const r = await fetch('https://api.razorpay.com/v1/orders', {method: 'POST', headers: {'Content-Type': 'application/json', Authorization: 'Basic ' + Buffer.from(keyId + ':' + keySecret).toString('base64')}, body: JSON.stringify({amount: amountPaise, currency: 'INR', receipt})});
      if (!r.ok) throw new Error('Razorpay order failed: ' + r.status);
      return r.json();
    },
    readWebhook(raw, headers) {
      const got = headers['x-razorpay-signature'] || '';
      const want = createHmac('sha256', webhookSecret).update(raw || '').digest('hex');
      if (got.length !== want.length || !timingSafeEqual(Buffer.from(got), Buffer.from(want))) return null;
      const e = JSON.parse(raw);
      const p = e.payload?.payment?.entity;
      return {captured: e.event === 'payment.captured', orderId: p?.order_id, paymentId: p?.id};
    },
  };
}
