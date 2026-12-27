const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function apiUrl(path) {
  return `${API_BASE}${path}`;
}

export function resolveMediaUrl(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:') || url.startsWith('blob:')) {
    return url;
  }
  if (url.startsWith('/uploads/') && API_BASE) {
    return `${API_BASE}${url}`;
  }
  return url;
}

export function getProjectThumbnail(project) {
  if (!project) return '';
  if (project.thumbnail_url) return resolveMediaUrl(project.thumbnail_url);
  if (Array.isArray(project.images) && project.images.length > 0) {
    const primary = project.images.find((i) => i.is_primary) || project.images[0];
    if (primary?.image_url) return resolveMediaUrl(primary.image_url);
  }
  return '';
}

export async function apiRequest(path, { method = 'GET', body, headers = {}, isFormData = false } = {}) {
  const reqHeaders = {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...headers
  };

  let payload = body;
  if (body && !isFormData && typeof body === 'object') {
    reqHeaders['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const res = await fetch(apiUrl(path), {
    method,
    headers: reqHeaders,
    body: payload,
    credentials: 'include'
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const validationMsg =
      Array.isArray(data?.details) && data.details.length
        ? data.details.map((d) => `${d.field ? `${d.field}: ` : ''}${d.message}`).join(' • ')
        : '';
    const err = new Error(validationMsg || data?.message || `Request failed (HTTP ${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

// Client-side validation helper for JPG, PNG, WebP uploads
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function validateImageFile(file) {
  if (!file) return 'No file selected.';
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return `"${file.name}" is not supported. Please choose a JPG, PNG, or WebP image.`;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return `"${file.name}" exceeds the 5 MB upload limit (${(file.size / (1024 * 1024)).toFixed(2)} MB).`;
  }
  return null;
}

export function formatDisplayDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(`${String(dateStr).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(dateStr).slice(0, 10);
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}
