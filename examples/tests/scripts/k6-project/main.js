// Mixed protocol and browser load. The scenarios below are the load that runs (`loadOwner: script`).
import http from 'k6/http';
import { browser } from 'k6/browser';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { baseUrl, parseUsers } from './lib/helpers.js';

const users = new SharedArray('users', () => parseUsers(open('./data/users.csv')));

export const options = {
  scenarios: {
    api: { executor: 'constant-vus', exec: 'api', vus: 24, duration: '60s' },
    ui: {
      executor: 'shared-iterations',
      exec: 'ui',
      vus: 1,
      iterations: 3,
      maxDuration: '60s',
      options: { browser: { type: 'chromium' } },
    },
  },
};

export function api() {
  const user = users[__VU % users.length];
  const res = http.get(`${baseUrl}/?user=${encodeURIComponent(user.username)}`);
  check(res, { 'status is 200': (r) => r.status === 200 });
  sleep(1);
}

export async function ui() {
  const page = await browser.newPage();
  try {
    const res = await page.goto(baseUrl);
    check(res, { 'page loads': (r) => r !== null && r.ok() });
  } finally {
    await page.close();
  }
}
