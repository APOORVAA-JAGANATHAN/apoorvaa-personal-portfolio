import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { createServer } from 'vite';
import { localProjectManagerPlugin } from '../vite-project-manager.js';

const temporaryRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'portfolio-local-manager-'));
let server;

after(async () => {
  if (server) await server.close();
  await fs.rm(temporaryRoot, { recursive: true, force: true });
});

test('development middleware creates, replaces, previews, and deletes project assets safely', async () => {
  const existingProject = {
    id: 'preserved-project',
    slug: 'preserved-project',
    title: 'Preserved project',
    thumbnail: '/projects/preserved-project/kept.jpg',
    screenshots: []
  };
  const projectPath = path.join(temporaryRoot, 'src', 'data', 'projects.json');
  const preservedAssetPath = path.join(temporaryRoot, 'public', 'projects', 'preserved-project', 'kept.jpg');
  await fs.mkdir(path.dirname(projectPath), { recursive: true });
  await fs.mkdir(path.dirname(preservedAssetPath), { recursive: true });
  await fs.writeFile(projectPath, `${JSON.stringify([existingProject], null, 2)}\n`);
  await fs.writeFile(preservedAssetPath, 'keep');

  const portProbe = net.createServer();
  await new Promise((resolve, reject) => {
    portProbe.once('error', reject);
    portProbe.listen(0, '127.0.0.1', resolve);
  });
  const port = portProbe.address().port;
  await new Promise((resolve, reject) => portProbe.close((error) => error ? reject(error) : resolve()));

  server = await createServer({
    configFile: false,
    root: temporaryRoot,
    cacheDir: path.join(temporaryRoot, '.vite-cache'),
    appType: 'custom',
    logLevel: 'silent',
    plugins: [localProjectManagerPlugin()],
    server: { host: '127.0.0.1', port, strictPort: true }
  });
  await server.listen();
  const address = server.httpServer.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const image = (byte) => `data:image/jpeg;base64,${Buffer.from([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, byte
  ]).toString('base64')}`;

  const createResponse = await fetch(`${baseUrl}/__local_manager/projects`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Manager Lifecycle Test',
      summary: 'Lifecycle test project',
      technologies: ['React'],
      thumbnailData: image(1),
      newScreenshotsData: [image(2), image(3)]
    })
  });
  assert.equal(createResponse.status, 201);
  const created = (await createResponse.json()).data;
  assert.equal(created.screenshots.length, 2);
  const projectFolder = path.join(temporaryRoot, 'public', 'projects', created.slug);
  const firstAssetUrls = [created.thumbnail, ...created.screenshots];
  assert.ok(firstAssetUrls.every((url) => url.startsWith(`/projects/${created.slug}/`)));
  for (const url of firstAssetUrls) {
    await fs.access(path.join(temporaryRoot, 'public', url.slice(1)));
  }

  const persistedAfterCreate = JSON.parse(await fs.readFile(projectPath, 'utf8'));
  assert.equal(persistedAfterCreate.length, 2);
  assert.equal(persistedAfterCreate[0].id, created.id);
  assert.deepEqual(persistedAfterCreate[1], existingProject);

  const updateResponse = await fetch(`${baseUrl}/__local_manager/projects/${encodeURIComponent(created.id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'Manager Lifecycle Test Updated',
      summary: 'Updated lifecycle test project',
      thumbnailData: image(4),
      screenshots: [],
      removedImages: created.screenshots,
      newScreenshotsData: [image(5), image(6)]
    })
  });
  assert.equal(updateResponse.status, 200);
  const updated = (await updateResponse.json()).data;
  assert.equal(updated.title, 'Manager Lifecycle Test Updated');
  assert.equal(updated.screenshots.length, 2);
  for (const url of firstAssetUrls) {
    await assert.rejects(fs.access(path.join(temporaryRoot, 'public', url.slice(1))));
  }
  for (const url of [updated.thumbnail, ...updated.screenshots]) {
    await fs.access(path.join(temporaryRoot, 'public', url.slice(1)));
  }

  const detailUrl = `${baseUrl}${updated.thumbnail}`;
  const previewResponse = await fetch(detailUrl);
  assert.equal(previewResponse.status, 200);
  assert.equal((await previewResponse.arrayBuffer()).byteLength, 12);

  const deleteResponse = await fetch(`${baseUrl}/__local_manager/projects/${encodeURIComponent(updated.id)}`, {
    method: 'DELETE'
  });
  assert.equal(deleteResponse.status, 200);
  await assert.rejects(fs.access(projectFolder));
  const remaining = JSON.parse(await fs.readFile(projectPath, 'utf8'));
  assert.deepEqual(remaining, [existingProject]);
  await fs.access(preservedAssetPath);
});

test('project manager middleware is restricted to the Vite development server', async () => {
  assert.equal(localProjectManagerPlugin().apply, 'serve');
  const appSource = await fs.readFile(new URL('../src/App.jsx', import.meta.url), 'utf8');
  assert.match(appSource, /import\.meta\.env\.DEV\s*&&\s*LocalProjectManager/);
});

test('development middleware adds, edits, moves, reorders, and deletes skills in skills.json', async () => {
  const initialGroups = [
    {
      id: 'frontend',
      index: '01',
      title: 'Frontend',
      subtitle: 'Interfaces & visual architecture',
      skills: [
        { id: 'html5', name: 'HTML5', code: 'H5', icon: 'Code2', note: 'Semantic markup', proficiency: '' },
        { id: 'css3', name: 'CSS3', code: 'C3', icon: 'Palette', note: 'Grid & Flexbox', proficiency: '' }
      ]
    }
  ];
  const skillsPath = path.join(temporaryRoot, 'src', 'data', 'skills.json');
  await fs.mkdir(path.dirname(skillsPath), { recursive: true });
  await fs.writeFile(skillsPath, `${JSON.stringify(initialGroups, null, 2)}\n`);

  const address = server.httpServer.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  // GET initial skills
  const getRes = await fetch(`${baseUrl}/__local_manager/skills`);
  assert.equal(getRes.status, 200);
  assert.equal((await getRes.json()).data[0].skills.length, 2);

  // POST add a skill with proficiency to a new category
  const postRes = await fetch(`${baseUrl}/__local_manager/skills`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'TypeScript',
      category: 'Frontend',
      proficiency: 'Advanced',
      code: 'TS',
      icon: 'Braces',
      note: 'Typed JavaScript'
    })
  });
  assert.equal(postRes.status, 201);
  const created = (await postRes.json()).data;
  assert.equal(created.skill.name, 'TypeScript');
  assert.equal(created.skill.proficiency, 'Advanced');
  assert.equal(created.groups[0].skills.length, 3);

  // PUT edit skill & move to a new category
  const putRes = await fetch(`${baseUrl}/__local_manager/skills/${encodeURIComponent(created.skill.id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'TypeScript 5',
      category: 'Tooling',
      proficiency: 'Intermediate',
      categorySubtitle: 'Languages & tooling'
    })
  });
  assert.equal(putRes.status, 200);
  const updated = (await putRes.json()).data;
  assert.equal(updated.skill.name, 'TypeScript 5');
  assert.equal(updated.category, 'Tooling');
  assert.equal(updated.groups.length, 2);

  // PUT reorder skills within Frontend
  const reordered = structuredClone(updated.groups);
  const [first] = reordered[0].skills.splice(0, 1);
  reordered[0].skills.push(first);
  const reorderRes = await fetch(`${baseUrl}/__local_manager/skills/reorder`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ groups: reordered })
  });
  assert.equal(reorderRes.status, 200);
  const reorderedData = (await reorderRes.json()).data;
  assert.deepEqual(reorderedData[0].skills.map((s) => s.id), ['css3', 'html5']);

  // DELETE added skill
  const delRes = await fetch(`${baseUrl}/__local_manager/skills/${encodeURIComponent(updated.skill.id)}`, {
    method: 'DELETE'
  });
  assert.equal(delRes.status, 200);
  const persisted = JSON.parse(await fs.readFile(skillsPath, 'utf8'));
  assert.deepEqual(persisted[0].skills.map((s) => s.id), ['css3', 'html5']);
  assert.equal(persisted[1].skills.length, 0);
});
