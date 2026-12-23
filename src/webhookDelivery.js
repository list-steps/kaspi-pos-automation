// Durable webhook retry bookkeeping. Do not acknowledge any non-2xx response.
export const sameDelivery = (a, b) =>
  a.hook.url === b.hook.url && a.payload.paymentId === b.payload.paymentId && a.payload.event === b.payload.event;

export const requireSuccessfulDelivery = (response) => {
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
};

export const nextDeliveryFailure = (delivery, now = Date.now()) => {
  const attempt = delivery.attempt || 1;
  if (attempt >= 3) return { ...delivery, deadLetter: true, failedAt: now };
  return { ...delivery, attempt: attempt + 1, executeAfter: now + (attempt === 1 ? 5000 : 30000) };
};

export const dueDeliveries = (deliveries, now = Date.now()) =>
  deliveries.filter((delivery) => !delivery.deadLetter && delivery.executeAfter <= now);

// The final bank status amount wins. A fixed QR generated with an accepted
// PaymentAmount may omit its amount in both responses; preserve that binding.
export const resolveWebhookAmount = (entry, data) => {
  if (data.Amount !== null && data.Amount !== undefined) return { amount: data.Amount, amountSource: 'status' };
  if (entry.meta.amount !== null && entry.meta.amount !== undefined) return { amount: entry.meta.amount, amountSource: 'creation_response' };
  const fixed = entry.meta.requestedAmount;
  if (entry.type === 'qr' && Number.isSafeInteger(fixed) && fixed > 0) {
    return { amount: fixed, amountSource: 'fixed_qr_creation' };
  }
  return { amount: null, amountSource: 'unavailable' };
};
