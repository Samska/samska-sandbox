// Browse journey: list, search, filter, sort and open a product detail. Read-only: safe on any environment.
// Usage: k6 run -e BASE_URL=http://localhost:8080 perf/browse.js
import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE } from './lib.js';

export const options = {
  scenarios: {
    browse: {
      executor: 'ramping-vus',
      startVUs: 1,
      stages: [
        { duration: '20s', target: Number(__ENV.VUS || 10) },
        { duration: '40s', target: Number(__ENV.VUS || 10) },
        { duration: '10s', target: 0 },
      ],
    },
  },
  // Informational in the baseline (SS-160): these only mark the run; they are not enforced in CI yet.
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{name:list}': ['p(95)<1000'],
    'http_req_duration{name:detail}': ['p(95)<1000'],
  },
};

const QUERIES = ['', 'bench', 'lamp', 'chair'];
const SORTS = ['', 'price_asc', 'price_desc', 'newest'];

export default function () {
  const q = QUERIES[Math.floor(Math.random() * QUERIES.length)];
  const sort = SORTS[Math.floor(Math.random() * SORTS.length)];
  const list = http.get(`${BASE}/api/products?size=12&q=${q}&sort=${sort}`, { tags: { name: 'list' } });
  check(list, { 'list 200': (r) => r.status === 200 });
  const items = list.status === 200 ? list.json('items') || [] : [];
  if (items.length > 0) {
    const pick = items[Math.floor(Math.random() * items.length)];
    const detail = http.get(`${BASE}/api/products/${pick.id}`, { tags: { name: 'detail' } });
    check(detail, { 'detail 200': (r) => r.status === 200 });
  }
  sleep(1);
}
