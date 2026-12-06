// Shared helpers for the k6 baseline (SS-160). Synthetic data only.
import http from 'k6/http';
import { check, fail } from 'k6';

export const BASE = (__ENV.BASE_URL || 'http://localhost:8080').replace(/\/$/, '');

export const ADDRESS = {
  fullName: 'Load Test',
  line: '1 Example Street',
  city: 'Exampleville',
  postalCode: '12345',
  country: 'Testland',
};

export function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Headers that echo the XSRF cookie, as the single-page application does. */
export function headers() {
  const cookies = http.cookieJar().cookiesForURL(`${BASE}/`);
  const token = (cookies['XSRF-TOKEN'] || [])[0];
  const h = { 'Content-Type': 'application/json' };
  if (token) h['X-XSRF-TOKEN'] = token;
  return h;
}

export function login() {
  http.get(`${BASE}/api/products?size=1`); // obtains the XSRF cookie
  const res = http.post(
    `${BASE}/api/auth/login`,
    JSON.stringify({ email: __ENV.ADMIN_EMAIL, password: __ENV.ADMIN_PASSWORD }),
    { headers: headers(), tags: { name: 'login' } },
  );
  if (!check(res, { 'login 200': (r) => r.status === 200 })) fail(`login answered ${res.status}`);
}
