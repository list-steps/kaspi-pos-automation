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
