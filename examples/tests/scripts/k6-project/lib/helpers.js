// TARGET_URL is a workspace config value bound by the test file (`config: [TARGET_URL]`).
export const baseUrl = __ENV.TARGET_URL || 'https://example.com';

export function parseUsers(csv) {
  const [header, ...rows] = csv.trim().split('\n');
  const names = header.split(',');
  return rows.map((row) => Object.fromEntries(row.split(',').map((value, i) => [names[i], value])));
}
