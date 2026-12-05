// Checkout journey: sign in, add one product to the cart, place an order. It CREATES ORDERS and consumes stock:
// run it only against a local stack or staging, never production. The store has one account, so every virtual user
// shares one Cart: keep VUS at 1 unless you want to see Cart revision conflicts (409) between users.
// Usage: k6 run -e BASE_URL=... -e ADMIN_EMAIL=... -e ADMIN_PASSWORD=... perf/checkout.js
import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE, ADDRESS, headers, login, uuid } from './lib.js';

export const options = {
  scenarios: {
    checkout: { executor: 'constant-vus', vus: Number(__ENV.VUS || 1), duration: __ENV.DURATION || '60s' },
  },
  thresholds: {
    http_req_failed: ['rate<0.05'],
    'http_req_duration{name:order}': ['p(95)<2000'],
  },
};

export function setup() {
  if (/store\.samska\.dev/.test(BASE)) throw new Error('refusing to create orders in production');
}

export default function () {
  if (!__ENV.ADMIN_EMAIL || !__ENV.ADMIN_PASSWORD) throw new Error('set ADMIN_EMAIL and ADMIN_PASSWORD');
  // One second of think time per iteration on every path, so a shopper places about one Order a second and the
  // example stock (25 each) is not exhausted in the first seconds.
  sleep(1);
  login();
  const list = http.get(`${BASE}/api/products?size=50`, { tags: { name: 'list' } });
  const candidates = (list.json('items') || []).filter((p) => (p.stock || 0) > 5 && !(p.variants && p.variants.length));
  if (candidates.length === 0) return;
  const product = candidates[Math.floor(Math.random() * candidates.length)];
  const add = http.post(`${BASE}/api/cart/items`, JSON.stringify({ productId: product.id, quantity: 1 }),
    { headers: headers(), tags: { name: 'cart' } });
  if (!check(add, { 'cart 2xx': (r) => r.status >= 200 && r.status < 300 })) return;
  const order = http.post(`${BASE}/api/orders`,
    JSON.stringify({ requestId: uuid(), cartRevision: add.json('revision'), address: ADDRESS }),
    { headers: headers(), tags: { name: 'order' } });
  check(order, { 'order 201': (r) => r.status === 201 });
}
