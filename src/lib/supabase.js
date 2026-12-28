import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage: window.sessionStorage,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    })
  : null;

export const CERTIFICATE_BUCKET = 'portfolio-certificates';
export const CERTIFICATE_MAX_BYTES = 8 * 1024 * 1024;
export const CERTIFICATE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf'
];

export const PROJECT_BUCKET = 'portfolio-projects';
export const PROJECT_MAX_BYTES = 8 * 1024 * 1024;
export const PROJECT_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp'
];
