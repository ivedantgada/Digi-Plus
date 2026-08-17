const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(payload.message || 'Request failed');
    error.status = response.status;
    error.payload = payload;
    throw error;
  }

  return payload;
}

export const api = {
  listIncidents(filters = {}) {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) {
        params.set(key, value);
      }
    });
    const query = params.toString() ? `?${params.toString()}` : '';
    return request(`/incidents${query}`);
  },
  getIncident(id) {
    return request(`/incidents/${id}`);
  },
  createIncident(payload) {
    return request('/incidents', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },
  updateIncident(id, payload) {
    return request(`/incidents/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  },
  retryAnalysis(id) {
    return request(`/incidents/${id}/retry-analysis`, { method: 'POST' });
  },
  retryEmbedding(id) {
    return request(`/incidents/${id}/retry-embedding`, { method: 'POST' });
  },
  listKbArticles() {
    return request('/kb-articles');
  },
  getAnalytics() {
    return request('/analytics');
  }
};
