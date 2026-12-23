import test from 'node:test';
import assert from 'node:assert/strict';
import { sameDelivery, requireSuccessfulDelivery, nextDeliveryFailure, dueDeliveries } from '../src/webhookDelivery.js';

test('only successful HTTP responses acknowledge a payment webhook', () => {
  for (const status of [200, 201, 204]) {
    assert.doesNotThrow(() => requireSuccessfulDelivery({ ok: true, status }));
  }
  for (const status of [400, 401, 429, 500, 502, 503]) {
    assert.throws(() => requireSuccessfulDelivery({ ok: false, status }), /HTTP/);
  }
});

test('failed payment deliveries are retried and retained for reconciliation', () => {
  const delivery = { hook: { url: 'http://localhost:3000/webhook' }, payload: { paymentId: 'mock', event: 'payment.success' }, attempt: 1, executeAfter: 100 };
  const first = nextDeliveryFailure(delivery, 100);
  assert.equal(first.executeAfter, 5100);
  assert.equal(first.attempt, 2);
  assert.deepEqual(dueDeliveries([first], 5099), []);
  assert.deepEqual(dueDeliveries([first], 5100), [first]);
  const second = nextDeliveryFailure(first, 5100);
  assert.equal(second.executeAfter, 35100);
  const exhausted = nextDeliveryFailure(second, 35100);
  assert.equal(exhausted.deadLetter, true);
  assert.equal(exhausted.payload.paymentId, 'mock');
  assert.equal(dueDeliveries([exhausted], 99999).length, 0);
  assert.equal(sameDelivery(delivery, exhausted), true);
  assert.equal(sameDelivery(delivery, { ...delivery, hook: { url: 'http://localhost:3001/webhook' } }), false);
});
