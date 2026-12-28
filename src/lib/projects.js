import { PROJECT_BUCKET, supabase } from './supabase';

export function slugifyProjectTitle(input) {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function getProjectImageExt(mimeType) {
  return {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp'
  }[mimeType];
}

export async function hasValidImageSignature(file) {
  if (!file) return true;
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (bytes.length < 12) return false;
  if (file.type === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (file.type === 'image/png') {
    return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  if (file.type === 'image/webp') {
    const header = String.fromCharCode(...bytes);
    return header.slice(0, 4) === 'RIFF' && header.slice(8, 12) === 'WEBP';
  }
  return false;
}

export function getPublicProjectImageUrl(storagePath) {
  if (!storagePath || !supabase) return '';
  const { data } = supabase.storage.from(PROJECT_BUCKET).getPublicUrl(storagePath);
  return data?.publicUrl || '';
}

export function normalizeSupabaseProject(row) {
  if (!row) return null;
  const storageScreenshots = (Array.isArray(row.screenshot_paths) ? row.screenshot_paths : [])
    .map((p) => getPublicProjectImageUrl(p))
    .filter(Boolean);
  const staticScreenshots = (Array.isArray(row.screenshot_urls) ? row.screenshot_urls : [])
    .filter(Boolean);
  const screenshots = Array.from(new Set([...storageScreenshots, ...staticScreenshots]));

  const thumbnail =
    (row.thumbnail_path ? getPublicProjectImageUrl(row.thumbnail_path) : '') ||
    row.thumbnail_url ||
    screenshots[0] ||
    '';

  return {
    id: row.id,
    slug: row.slug,
    title: row.title || '',
    category: row.category || 'Web Applications',
    summary: row.summary || '',
    description: row.description || row.summary || '',
    technologies: Array.isArray(row.technologies) ? row.technologies : [],
    highlights: Array.isArray(row.highlights) ? row.highlights : [],
    thumbnail,
    thumbnailPath: row.thumbnail_path || '',
    thumbnailUrl: row.thumbnail_url || '',
    screenshots,
    screenshotPaths: Array.isArray(row.screenshot_paths) ? row.screenshot_paths : [],
    screenshotUrls: Array.isArray(row.screenshot_urls) ? row.screenshot_urls : [],
    githubUrl: row.github_url || '',
    liveUrl: row.live_url || '',
    completionDate: row.completion_date || '',
    status: row.status || 'Completed',
    featured: Boolean(row.featured),
    published: row.published !== undefined ? Boolean(row.published) : true,
    createdAt: row.created_at || '',
    source: 'supabase'
  };
}

export function sortProjectsLatest(list) {
  return [...list].sort((a, b) => {
    const da = a.completionDate ? new Date(a.completionDate).getTime() : 0;
    const db = b.completionDate ? new Date(b.completionDate).getTime() : 0;
    if (db !== da) return db - da;
    return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  });
}

export const PUBLIC_PROJECT_COLUMNS =
  'id, slug, title, category, summary, description, technologies, highlights, thumbnail_path, thumbnail_url, screenshot_paths, screenshot_urls, github_url, live_url, completion_date, status, featured, published, created_at';
