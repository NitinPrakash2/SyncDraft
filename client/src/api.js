const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const TOKEN_KEY = 'syncdraft_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorMessage = `Request failed (${response.status})`;
    try {
      const payload = await response.json();
      if (payload?.error) errorMessage = payload.error;
    } catch {
      // ignore non-JSON error body
    }
    const err = new Error(errorMessage);
    err.status = response.status;
    throw err;
  }

  return response.json();
}

export const api = {
  // Public stats
  getStats: () => request('/stats'),

  // Auth
  getDemoUsers: () => request('/auth/demo-users'),
  register: (payload) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/auth/me'),
  listUsers: () => request('/auth/users'),

  // Documents
  listDocuments: (filter = 'all', q = '') => {
    const params = new URLSearchParams();
    if (filter) params.set('filter', filter);
    if (q) params.set('q', q);
    return request(`/documents?${params.toString()}`);
  },
  getDocument: (id) => request(`/documents/${id}`),
  createDocument: (payload = {}) =>
    request('/documents', { method: 'POST', body: JSON.stringify(payload) }),
  updateDocument: (id, payload) =>
    request(`/documents/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteDocument: (id) => request(`/documents/${id}`, { method: 'DELETE' }),

  // File import
  importDocument: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return request('/documents/import', { method: 'POST', body: formData });
  },

  // Sharing
  shareDocument: (id, email, role) =>
    request(`/documents/${id}/share`, {
      method: 'POST',
      body: JSON.stringify({ email, role }),
    }),
  updateCollaboratorRole: (id, userId, role) =>
    request(`/documents/${id}/share/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  revokeCollaborator: (id, userId) =>
    request(`/documents/${id}/share/${userId}`, { method: 'DELETE' }),

  // Attachments
  uploadAttachment: (docId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return request(`/documents/${docId}/attachments`, {
      method: 'POST',
      body: formData,
    });
  },
  deleteAttachment: (docId, attachmentId) =>
    request(`/documents/${docId}/attachments/${attachmentId}`, {
      method: 'DELETE',
    }),
  downloadAttachment: async (docId, attachmentId, filename) => {
    const token = getStoredToken();
    const response = await fetch(
      `${API_BASE}/documents/${docId}/attachments/${attachmentId}`,
      {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      }
    );
    if (!response.ok) {
      throw new Error('Failed to download attachment.');
    }
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};
