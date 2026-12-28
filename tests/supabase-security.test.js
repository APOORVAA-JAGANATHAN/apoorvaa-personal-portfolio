import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

const root = process.cwd();
const sql = await fs.readFile(path.join(root, 'supabase', 'certificates.sql'), 'utf8');
const projectsSql = await fs.readFile(path.join(root, 'supabase', 'projects.sql'), 'utf8');
const client = await fs.readFile(path.join(root, 'src', 'lib', 'supabase.js'), 'utf8');
const adminDashboard = await fs.readFile(path.join(root, 'src', 'pages', 'OnlineAdminDashboard.jsx'), 'utf8');
const projectsManager = await fs.readFile(path.join(root, 'src', 'pages', 'OnlineProjectsManager.jsx'), 'utf8');
const manager = await fs.readFile(path.join(root, 'src', 'pages', 'OnlineCertificateManager.jsx'), 'utf8');
const gallery = await fs.readFile(path.join(root, 'src', 'components', 'CertificationsSection.jsx'), 'utf8');
const projectsGallery = await fs.readFile(path.join(root, 'src', 'components', 'ProjectsSection.jsx'), 'utf8');
const projectDetail = await fs.readFile(path.join(root, 'src', 'pages', 'ProjectDetailPage.jsx'), 'utf8');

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

test('project database and storage policies use public-read images with admin-only writes', () => {
  assert.match(projectsSql, /alter table public\.projects enable row level security/i);
  assert.match(projectsSql, /app_metadata'\s*->>\s*'portfolio_admin'/i);
  assert.match(projectsSql, /for select[\s\S]*?to anon, authenticated[\s\S]*?using \(published or \(select public\.is_portfolio_admin\(\)\)\)/i);
  assert.match(projectsSql, /for insert[\s\S]*?to authenticated[\s\S]*?with check \(\(select public\.is_portfolio_admin\(\)\)\)/i);
  assert.match(projectsSql, /for update[\s\S]*?to authenticated[\s\S]*?using \(\(select public\.is_portfolio_admin\(\)\)\)[\s\S]*?with check \(\(select public\.is_portfolio_admin\(\)\)\)/i);
  assert.match(projectsSql, /for delete[\s\S]*?to authenticated[\s\S]*?using \(\(select public\.is_portfolio_admin\(\)\)\)/i);
  assert.match(projectsSql, /values \([\s\S]*?'portfolio-projects',\s*'portfolio-projects',\s*true/i);
  assert.match(projectsSql, /"Project images are publicly readable"[\s\S]*?using \(bucket_id = 'portfolio-projects'\)/i);
  assert.match(projectsSql, /"Portfolio admins can upload project images"[\s\S]*?is_portfolio_admin\(\)/i);
  assert.match(projectsSql, /"Portfolio admins can update project images"[\s\S]*?is_portfolio_admin\(\)/i);
  assert.match(projectsSql, /"Portfolio admins can delete project images"[\s\S]*?is_portfolio_admin\(\)/i);
  assert.match(projectsSql, /alter publication supabase_realtime add table public\.projects/i);
});

test('client uses only public Supabase configuration and keeps management behind admin claim', () => {
  assert.match(client, /VITE_SUPABASE_URL/);
  assert.match(client, /VITE_SUPABASE_ANON_KEY/);
  assert.match(client, /PROJECT_BUCKET\s*=\s*'portfolio-projects'/);
  assert.doesNotMatch(client, /service[_-]?role/i);
  assert.doesNotMatch(projectsManager, /service[_-]?role/i);
  assert.doesNotMatch(adminDashboard, /service[_-]?role/i);
  assert.match(adminDashboard, /getUser\(\)/);
  assert.match(adminDashboard, /app_metadata\?\.portfolio_admin === true/);
  assert.match(adminDashboard, /signInWithPassword/);
  assert.match(adminDashboard, /OnlineProjectsManager/);
  assert.match(adminDashboard, /OnlineCertificateManager embedded/);
  assert.match(projectsManager, /hasValidImageSignature/);
  assert.match(manager, /getUser\(\)/);
  assert.match(manager, /app_metadata\?\.portfolio_admin === true/);
  assert.match(manager, /signInWithPassword/);
  assert.match(manager, /signCertificateUrls\(result\.data\.storage_path\)/);
  assert.match(manager, /hasValidCertificateSignature/);
  assert.match(gallery, /\.eq\('published', true\)/);
  assert.match(gallery, /postgres_changes/);
  assert.match(projectsGallery, /\.eq\('published', true\)/);
  assert.match(projectsGallery, /postgres_changes/);
  assert.match(projectDetail, /\.eq\('published', true\)/);
});
