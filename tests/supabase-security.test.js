import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

const root = process.cwd();
const sql = await fs.readFile(path.join(root, 'supabase', 'certificates.sql'), 'utf8');
const client = await fs.readFile(path.join(root, 'src', 'lib', 'supabase.js'), 'utf8');
const manager = await fs.readFile(path.join(root, 'src', 'pages', 'OnlineCertificateManager.jsx'), 'utf8');
const gallery = await fs.readFile(path.join(root, 'src', 'components', 'CertificationsSection.jsx'), 'utf8');

test('certificate database and storage policies restrict writes to protected admins', () => {
  assert.match(sql, /alter table public\.certificates enable row level security/i);
  assert.match(sql, /app_metadata'\s*->>\s*'portfolio_admin'/i);
  assert.match(sql, /for insert[\s\S]*?to authenticated[\s\S]*?with check \(\(select public\.is_portfolio_admin\(\)\)\)/i);
  assert.match(sql, /for update[\s\S]*?to authenticated[\s\S]*?using \(\(select public\.is_portfolio_admin\(\)\)\)[\s\S]*?with check \(\(select public\.is_portfolio_admin\(\)\)\)/i);
  assert.match(sql, /for delete[\s\S]*?to authenticated[\s\S]*?using \(\(select public\.is_portfolio_admin\(\)\)\)/i);
  assert.match(sql, /values \([\s\S]*?'portfolio-certificates',\s*'portfolio-certificates',\s*false/i);
  assert.match(sql, /published or \(select public\.is_portfolio_admin\(\)\)/i);
  assert.match(sql, /c\.published = true/i);
});

test('client uses only public Supabase configuration and keeps management behind admin claim', () => {
  assert.match(client, /VITE_SUPABASE_URL/);
  assert.match(client, /VITE_SUPABASE_ANON_KEY/);
  assert.doesNotMatch(client, /service[_-]?role/i);
  assert.match(manager, /getUser\(\)/);
  assert.match(manager, /app_metadata\?\.portfolio_admin === true/);
  assert.match(manager, /signInWithPassword/);
  assert.match(manager, /signCertificateUrls\(result\.data\.storage_path\)/);
  assert.match(manager, /hasValidCertificateSignature/);
  assert.match(gallery, /\.eq\('published', true\)/);
  assert.match(gallery, /postgres_changes/);
});
