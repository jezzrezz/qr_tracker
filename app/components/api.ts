// Small helper for calling our API routes from the browser.
// Sends JSON, reads JSON, and turns an error response into a thrown Error.
export async function api(url: string, method = 'GET', body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const statuses = ['Untested', 'In progress', 'Validated', 'Rejected', 'Deployed'];

// Postgres returns big numbers and decimals as text; this shows them nicely.
export function num(value: string | number | null | undefined, digits = 2) {
  if (value === null || value === undefined || value === '') return '—';
  return Number(value).toFixed(digits);
}
