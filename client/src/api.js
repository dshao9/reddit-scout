async function apiFetch(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
}

export function getLeads(filters) {
  const p = new URLSearchParams();
  if (filters.product !== 'all') p.set('product', filters.product);
  if (filters.status !== 'all')  p.set('status', filters.status);
  if (filters.q)                 p.set('q', filters.q);
  return apiFetch('GET', `/api/leads?${p}`);
}

export const getStats  = ()          => apiFetch('GET',    '/api/stats');
export const getConfig = ()          => apiFetch('GET',    '/api/config');
export const patchLead = (id, body)  => apiFetch('PATCH',  `/api/leads/${id}`, body);
export const deleteLead = (id)       => apiFetch('DELETE', `/api/leads/${id}`);
