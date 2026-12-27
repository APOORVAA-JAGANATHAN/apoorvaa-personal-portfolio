import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

/**
 * DEV-ONLY Vite Plugin: Local Project Upload Management API
 * Mounted ONLY during `vite dev` (configureServer). Never included in production builds (`dist/`).
 * Writes directly to:
 *   - portfolio/src/data/projects.json
 *   - portfolio/public/projects/<slug>/<filename>
 */

const ALLOWED_EXT_BY_MIME = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['application/pdf', '.pdf']
]);

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB local limit

function slugify(input) {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function safeResolveUnder(baseDir, relUrl, prefix) {
  if (!relUrl || typeof relUrl !== 'string' || !relUrl.startsWith(`${prefix}/`)) return null;
  const normalized = path.normalize(relUrl.slice(prefix.length + 1));
  if (normalized.startsWith('..') || path.isAbsolute(normalized)) return null;
  const full = path.resolve(baseDir, normalized);
  if (!full.startsWith(`${path.resolve(baseDir)}${path.sep}`)) return null;
  return full;
}

function isProjectAssetPath(value) {
  return typeof value === 'string' &&
    (value.startsWith('/projects/') || value.startsWith('/assets/projects/'));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > 100 * 1024 * 1024) {
        reject(new Error('Request payload too large (max 100 MB).'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error('Invalid JSON payload.'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function hasValidFileSignature(buffer, mimeType) {
  if (!buffer || buffer.length < 5) return false;
  if (mimeType === 'application/pdf') return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  if (buffer.length < 12) return false;
  if (mimeType === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function parseDataUrl(dataUrl, { allowPdf = false } = {}) {
  if (typeof dataUrl !== 'string') throw new Error('Image data is missing.');
  const types = allowPdf
    ? 'image\\/(?:jpeg|png|webp)|application\\/pdf'
    : 'image\\/(?:jpeg|png|webp)';
  const match = dataUrl.match(new RegExp(`^data:(${types});base64,([A-Za-z0-9+/=]+)$`));
  if (!match) {
    throw new Error(allowPdf
      ? 'Unsupported file format. Please upload JPG, PNG, WebP, or PDF.'
      : 'Unsupported image format. Please upload JPG, PNG, or WebP.');
  }
  const mimeType = match[1];
  const ext = ALLOWED_EXT_BY_MIME.get(mimeType);
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > MAX_BYTES) {
    throw new Error('Image exceeds the 8 MB limit.');
  }
  if (!hasValidFileSignature(buffer, mimeType)) {
    throw new Error('File content does not match its declared file type.');
  }
  return { buffer, ext };
}

export function localProjectManagerPlugin() {
  return {
    name: 'local-project-manager',
    apply: 'serve', // STRICTLY dev-server only — NEVER runs during `vite build`
    configureServer(server) {
      const rootDir = server.config.root || process.cwd();
      const projectsJsonPath = path.resolve(rootDir, 'src', 'data', 'projects.json');
      const skillsJsonPath = path.resolve(rootDir, 'src', 'data', 'skills.json');
      const certificatesJsonPath = path.resolve(rootDir, 'src', 'data', 'certificates.json');
      const publicProjectsDir = path.resolve(rootDir, 'public', 'projects');
      const legacyPublicProjectsDir = path.resolve(rootDir, 'public', 'assets', 'projects');
      const publicCertificatesDir = path.resolve(rootDir, 'public', 'assets', 'certificates');

      const loadProjects = async () => {
        try {
          const raw = await fs.readFile(projectsJsonPath, 'utf8');
          const parsed = JSON.parse(raw);
          return Array.isArray(parsed) ? parsed : [];
        } catch (err) {
          if (err.code === 'ENOENT') return [];
          throw err;
        }
      };

      const saveProjects = async (list) => {
        await fs.mkdir(path.dirname(projectsJsonPath), { recursive: true });
        await fs.writeFile(projectsJsonPath, `${JSON.stringify(list, null, 2)}\n`, 'utf8');
      };

      const loadCertificates = async () => {
        try {
          const raw = await fs.readFile(certificatesJsonPath, 'utf8');
          const parsed = JSON.parse(raw);
          return Array.isArray(parsed) ? parsed : [];
        } catch (err) {
          if (err.code === 'ENOENT') return [];
          throw err;
        }
      };

      const saveCertificates = async (list) => {
        await fs.mkdir(path.dirname(certificatesJsonPath), { recursive: true });
        await fs.writeFile(certificatesJsonPath, `${JSON.stringify(list, null, 2)}\n`, 'utf8');
      };

      const loadSkills = async () => {
        try {
          const raw = await fs.readFile(skillsJsonPath, 'utf8');
          const parsed = JSON.parse(raw);
          return Array.isArray(parsed) ? parsed : [];
        } catch (err) {
          if (err.code === 'ENOENT') return [];
          throw err;
        }
      };

      const reindexSkillGroups = (groups) =>
        groups.map((group, idx) => ({
          id: slugify(group.id || group.title) || `category-${idx + 1}`,
          index: String(idx + 1).padStart(2, '0'),
          title: String(group.title || '').trim() || `Category ${idx + 1}`,
          subtitle: String(group.subtitle || '').trim(),
          skills: Array.isArray(group.skills) ? group.skills : []
        }));

      const saveSkills = async (groups) => {
        const normalized = reindexSkillGroups(groups);
        await fs.mkdir(path.dirname(skillsJsonPath), { recursive: true });
        await fs.writeFile(skillsJsonPath, `${JSON.stringify(normalized, null, 2)}\n`, 'utf8');
        return normalized;
      };

      const deriveSkillCode = (name) => {
        const cleaned = String(name || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
        return (cleaned.slice(0, 3) || 'SKL');
      };

      const uniqueSkillId = (groups, baseName) => {
        const base = slugify(baseName) || `skill-${Date.now()}`;
        const existing = new Set();
        for (const group of groups) {
          for (const skill of group.skills || []) {
            if (skill.id) existing.add(skill.id);
          }
        }
        if (!existing.has(base)) return base;
        let counter = 2;
        while (existing.has(`${base}-${counter}`)) counter += 1;
        return `${base}-${counter}`;
      };

      const sanitizeSkill = (raw, fallbackId) => {
        const name = String(raw.name || '').trim();
        const code = String(raw.code || '').trim().toUpperCase().slice(0, 5) || deriveSkillCode(name);
        const icon = String(raw.icon || 'Code2').trim() || 'Code2';
        const note = String(raw.note || '').trim();
        const proficiency = String(raw.proficiency || '').trim();
        return {
          id: fallbackId || slugify(raw.id || name) || `skill-${Date.now()}`,
          name,
          code,
          icon,
          note,
          proficiency
        };
      };

      const saveImageDataUrl = async (slug, dataUrl, prefix = 'img') => {
        const { buffer, ext } = parseDataUrl(dataUrl);
        const dir = path.join(publicProjectsDir, slug);
        await fs.mkdir(dir, { recursive: true });
        const filename = `${prefix}-${crypto.randomBytes(4).toString('hex')}${ext}`;
        await fs.writeFile(path.join(dir, filename), buffer);
        return `/projects/${slug}/${filename}`;
      };

      const saveCertificateDataUrl = async (slug, dataUrl) => {
        const { buffer, ext } = parseDataUrl(dataUrl, { allowPdf: true });
        const dir = path.join(publicCertificatesDir, slug);
        await fs.mkdir(dir, { recursive: true });
        const filename = `certificate-${crypto.randomBytes(4).toString('hex')}${ext}`;
        await fs.writeFile(path.join(dir, filename), buffer);
        return `/assets/certificates/${slug}/${filename}`;
      };

      server.middlewares.use('/__local_manager', async (req, res, next) => {
        try {
          const urlPath = (req.url || '').split('?')[0];

          // Reject non-loopback requests for safety
          const remote = req.socket?.remoteAddress || '';
          if (
            remote &&
            remote !== '127.0.0.1' &&
            remote !== '::1' &&
            remote !== '::ffff:127.0.0.1'
          ) {
            return sendJson(res, 403, { success: false, message: 'Localhost access only.' });
          }

          // GET /__local_manager/projects
          if (req.method === 'GET' && urlPath === '/projects') {
            const projects = await loadProjects();
            return sendJson(res, 200, { success: true, data: projects });
          }

          if (req.method === 'GET' && urlPath === '/certificates') {
            const certificates = await loadCertificates();
            return sendJson(res, 200, { success: true, data: certificates });
          }

          // GET /__local_manager/skills
          if (req.method === 'GET' && urlPath === '/skills') {
            const skills = await loadSkills();
            return sendJson(res, 200, { success: true, data: skills });
          }

          // POST /__local_manager/skills (Add a skill to an existing or new category)
          if (req.method === 'POST' && urlPath === '/skills') {
            const body = await readJsonBody(req);
            const name = String(body.name || '').trim();
            const categoryTitle = String(body.category || '').trim();
            if (!name) {
              return sendJson(res, 400, { success: false, message: 'Skill name is required.' });
            }
            if (!categoryTitle) {
              return sendJson(res, 400, { success: false, message: 'Skill category is required.' });
            }

            const groups = await loadSkills();
            const id = uniqueSkillId(groups, body.id || name);
            const skill = sanitizeSkill({ ...body, name }, id);
            const catKey = slugify(categoryTitle);

            let targetGroup = groups.find(
              (g) => slugify(g.id) === catKey || slugify(g.title) === catKey
            );
            if (!targetGroup) {
              targetGroup = {
                id: catKey || `category-${groups.length + 1}`,
                index: String(groups.length + 1).padStart(2, '0'),
                title: categoryTitle,
                subtitle: String(body.categorySubtitle || '').trim(),
                skills: []
              };
              groups.push(targetGroup);
            }
            targetGroup.skills.push(skill);

            const saved = await saveSkills(groups);
            return sendJson(res, 201, {
              success: true,
              data: { skill, category: targetGroup.title, groups: saved }
            });
          }

          // PUT /__local_manager/skills/reorder (Persist reordered skills / categories)
          if (req.method === 'PUT' && urlPath === '/skills/reorder') {
            const body = await readJsonBody(req);
            if (!Array.isArray(body.groups)) {
              return sendJson(res, 400, { success: false, message: 'Groups array is required.' });
            }
            const usedIds = new Set();
            const cleaned = body.groups.map((group, gIdx) => {
              const title = String(group?.title || '').trim() || `Category ${gIdx + 1}`;
              const skills = (Array.isArray(group?.skills) ? group.skills : [])
                .filter((s) => s && String(s.name || '').trim())
                .map((s) => {
                  const base = slugify(s.id || s.name) || `skill-${Date.now()}`;
                  let id = base;
                  let c = 2;
                  while (usedIds.has(id)) {
                    id = `${base}-${c}`;
                    c += 1;
                  }
                  usedIds.add(id);
                  return sanitizeSkill(s, id);
                });
              return {
                id: slugify(group?.id || title) || `category-${gIdx + 1}`,
                index: String(gIdx + 1).padStart(2, '0'),
                title,
                subtitle: String(group?.subtitle || '').trim(),
                skills
              };
            });
            const saved = await saveSkills(cleaned);
            return sendJson(res, 200, { success: true, data: saved });
          }

          // PUT /__local_manager/skills/:id (Edit skill & optionally move category)
          const skillMatch = urlPath.match(/^\/skills\/([^/]+)$/);
          if (req.method === 'PUT' && skillMatch) {
            const targetId = decodeURIComponent(skillMatch[1]);
            const body = await readJsonBody(req);
            const groups = await loadSkills();

            let sourceGroup = null;
            let sourceIdx = -1;
            for (const g of groups) {
              const idx = (g.skills || []).findIndex((s) => s.id === targetId || slugify(s.name) === slugify(targetId));
              if (idx !== -1) {
                sourceGroup = g;
                sourceIdx = idx;
                break;
              }
            }
            if (!sourceGroup || sourceIdx === -1) {
              return sendJson(res, 404, { success: false, message: 'Skill not found.' });
            }

            const existing = sourceGroup.skills[sourceIdx];
            const nextName = String(body.name ?? existing.name).trim();
            if (!nextName) {
              return sendJson(res, 400, { success: false, message: 'Skill name is required.' });
            }
            const updatedSkill = sanitizeSkill(
              {
                name: nextName,
                code: body.code !== undefined ? body.code : existing.code,
                icon: body.icon !== undefined ? body.icon : existing.icon,
                note: body.note !== undefined ? body.note : existing.note,
                proficiency: body.proficiency !== undefined ? body.proficiency : existing.proficiency
              },
              existing.id
            );

            const targetCategoryTitle = String(body.category ?? sourceGroup.title).trim() || sourceGroup.title;
            const targetCatKey = slugify(targetCategoryTitle);
            const sameCategory =
              slugify(sourceGroup.id) === targetCatKey || slugify(sourceGroup.title) === targetCatKey;

            let finalCategoryTitle = sourceGroup.title;
            if (sameCategory) {
              sourceGroup.skills[sourceIdx] = updatedSkill;
            } else {
              sourceGroup.skills.splice(sourceIdx, 1);
              let destGroup = groups.find(
                (g) => slugify(g.id) === targetCatKey || slugify(g.title) === targetCatKey
              );
              if (!destGroup) {
                destGroup = {
                  id: targetCatKey || `category-${groups.length + 1}`,
                  index: String(groups.length + 1).padStart(2, '0'),
                  title: targetCategoryTitle,
                  subtitle: String(body.categorySubtitle || '').trim(),
                  skills: []
                };
                groups.push(destGroup);
              }
              destGroup.skills.push(updatedSkill);
              finalCategoryTitle = destGroup.title;
            }

            const saved = await saveSkills(groups);
            return sendJson(res, 200, {
              success: true,
              data: { skill: updatedSkill, category: finalCategoryTitle, groups: saved }
            });
          }

          // DELETE /__local_manager/skills/:id (Remove skill from skills.json)
          if (req.method === 'DELETE' && skillMatch) {
            const targetId = decodeURIComponent(skillMatch[1]);
            const groups = await loadSkills();
            let removed = false;
            for (const g of groups) {
              const before = (g.skills || []).length;
              g.skills = (g.skills || []).filter((s) => s.id !== targetId);
              if (g.skills.length < before) {
                removed = true;
                break;
              }
            }
            if (!removed) {
              return sendJson(res, 404, { success: false, message: 'Skill not found.' });
            }
            const saved = await saveSkills(groups);
            return sendJson(res, 200, { success: true, data: saved });
          }

          // POST /__local_manager/projects (Create new project + save images)
          if (req.method === 'POST' && urlPath === '/projects') {
            const body = await readJsonBody(req);
            const title = String(body.title || '').trim();
            if (title.length < 2) {
              return sendJson(res, 400, { success: false, message: 'Project title is required.' });
            }

            const projects = await loadProjects();
            const baseSlug = slugify(body.slug || title) || `project-${Date.now()}`;
            const exists = projects.some((p) => p.slug === baseSlug || p.id === baseSlug);
            const slug = exists ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

            let thumbnail = isProjectAssetPath(body.thumbnail)
              ? body.thumbnail
              : '';
            if (body.thumbnailData) {
              thumbnail = await saveImageDataUrl(slug, body.thumbnailData, 'thumbnail');
            }

            const screenshots = Array.isArray(body.screenshots)
              ? body.screenshots.filter(isProjectAssetPath)
              : [];

            if (Array.isArray(body.newScreenshotsData)) {
              for (let i = 0; i < body.newScreenshotsData.length; i++) {
                const savedUrl = await saveImageDataUrl(slug, body.newScreenshotsData[i], `shot-${i + 1}`);
                screenshots.push(savedUrl);
              }
            }

            if (!thumbnail && screenshots.length > 0) {
              thumbnail = screenshots[0];
            }

            const newProject = {
              id: slug,
              slug,
              title,
              category: String(body.category || 'Web Application').trim() || 'Web Application',
              summary: String(body.summary || '').trim(),
              description: String(body.description || body.summary || '').trim(),
              technologies: Array.isArray(body.technologies)
                ? body.technologies.map((t) => String(t).trim()).filter(Boolean)
                : [],
              highlights: Array.isArray(body.highlights)
                ? body.highlights.map((h) => String(h).trim()).filter(Boolean)
                : [],
              thumbnail,
              screenshots,
              githubUrl: String(body.githubUrl || '').trim(),
              liveUrl: String(body.liveUrl || '').trim(),
              completionDate: String(body.completionDate || '').trim(),
              status: String(body.status || 'Completed').trim() || 'Completed',
              featured: Boolean(body.featured)
            };

            const updated = [newProject, ...projects];
            await saveProjects(updated);
            return sendJson(res, 201, { success: true, data: newProject });
          }

          // PUT /__local_manager/projects/:id (Edit project + replace/add/remove images)
          const putMatch = urlPath.match(/^\/projects\/([^/]+)$/);
          if (req.method === 'PUT' && putMatch) {
            const targetId = decodeURIComponent(putMatch[1]);
            const body = await readJsonBody(req);
            const projects = await loadProjects();
            const idx = projects.findIndex((p) => p.id === targetId || p.slug === targetId);
            if (idx === -1) {
              return sendJson(res, 404, { success: false, message: 'Project not found.' });
            }

            const current = projects[idx];
            const slug = current.slug || slugify(current.title);

            // Handle thumbnail replacement or removal
            let thumbnail = current.thumbnail || '';
            const removedPaths = new Set(
              Array.isArray(body.removedImages) ? body.removedImages : []
            );

            if (body.removeThumbnail && thumbnail) {
              removedPaths.add(thumbnail);
              thumbnail = '';
            }
            if (body.thumbnailData) {
              if (current.thumbnail && current.thumbnail !== thumbnail) {
                removedPaths.add(current.thumbnail);
              }
              const oldThumb = current.thumbnail;
              thumbnail = await saveImageDataUrl(slug, body.thumbnailData, 'thumbnail');
              if (oldThumb && (oldThumb.startsWith(`/projects/${slug}/`) ||
                oldThumb.startsWith(`/assets/projects/${slug}/`))) {
                removedPaths.add(oldThumb);
              }
            }

            let screenshots = Array.isArray(body.screenshots)
              ? body.screenshots.filter((s) => isProjectAssetPath(s) && !removedPaths.has(s))
              : (current.screenshots || []).filter((s) => !removedPaths.has(s));

            if (Array.isArray(body.newScreenshotsData)) {
              for (let i = 0; i < body.newScreenshotsData.length; i++) {
                const savedUrl = await saveImageDataUrl(slug, body.newScreenshotsData[i], `shot-${Date.now().toString(36)}-${i + 1}`);
                screenshots.push(savedUrl);
              }
            }

            // Safely unlink removed files ONLY if no longer referenced by thumbnail or screenshots
            for (const rel of removedPaths) {
              if (rel === thumbnail || screenshots.includes(rel)) continue;
              const full = rel.startsWith('/assets/projects/')
                ? safeResolveUnder(legacyPublicProjectsDir, rel, '/assets/projects')
                : safeResolveUnder(publicProjectsDir, rel, '/projects');
              if (full) {
                await fs.unlink(full).catch((err) => {
                  if (err.code !== 'ENOENT') throw err;
                });
              }
            }

            const updatedProject = {
              ...current,
              title: String(body.title ?? current.title).trim(),
              category: String(body.category ?? current.category).trim() || 'Web Application',
              summary: String(body.summary ?? current.summary).trim(),
              description: String(body.description ?? current.description).trim(),
              technologies: Array.isArray(body.technologies)
                ? body.technologies.map((t) => String(t).trim()).filter(Boolean)
                : current.technologies,
              highlights: Array.isArray(body.highlights)
                ? body.highlights.map((h) => String(h).trim()).filter(Boolean)
                : current.highlights,
              thumbnail,
              screenshots,
              githubUrl: String(body.githubUrl ?? current.githubUrl).trim(),
              liveUrl: String(body.liveUrl ?? current.liveUrl).trim(),
              completionDate: String(body.completionDate ?? current.completionDate).trim(),
              status: String(body.status ?? current.status ?? 'Completed').trim() || 'Completed',
              featured: body.featured !== undefined ? Boolean(body.featured) : current.featured
            };

            projects[idx] = updatedProject;
            await saveProjects(projects);
            return sendJson(res, 200, { success: true, data: updatedProject });
          }

          // DELETE /__local_manager/projects/:id (Delete entry + its folder)
          if (req.method === 'DELETE' && putMatch) {
            const targetId = decodeURIComponent(putMatch[1]);
            const projects = await loadProjects();
            const target = projects.find((p) => p.id === targetId || p.slug === targetId);
            if (!target) {
              return sendJson(res, 404, { success: false, message: 'Project not found.' });
            }

            const nextList = projects.filter((p) => p.id !== target.id && p.slug !== target.slug);
            await saveProjects(nextList);

            const folderPath = path.resolve(publicProjectsDir, target.slug);
            if (folderPath.startsWith(path.resolve(publicProjectsDir) + path.sep)) {
              await fs.rm(folderPath, { recursive: true, force: true });
            }
            const legacyFolderPath = path.resolve(legacyPublicProjectsDir, target.slug);
            if (legacyFolderPath.startsWith(legacyPublicProjectsDir + path.sep)) {
              await fs.rm(legacyFolderPath, { recursive: true, force: true });
            }

            return sendJson(res, 200, { success: true, message: 'Project deleted cleanly.' });
          }

          if (req.method === 'POST' && urlPath === '/certificates') {
            const body = await readJsonBody(req);
            const title = String(body.title || '').trim();
            const issuer = String(body.issuer || '').trim();
            if (title.length < 2 || issuer.length < 2 || !body.fileData) {
              return sendJson(res, 400, {
                success: false,
                message: 'Certificate title, issuing organization, and a certificate file are required.'
              });
            }

            const certificates = await loadCertificates();
            const baseSlug = slugify(title) || `certificate-${Date.now()}`;
            const slug = certificates.some((item) => item.id === baseSlug)
              ? `${baseSlug}-${Date.now().toString(36)}`
              : baseSlug;
            const fileUrl = await saveCertificateDataUrl(slug, body.fileData);
            const certificate = {
              id: slug,
              title,
              issuer,
              category: String(body.category || 'Certification').trim() || 'Certification',
              completionDate: String(body.completionDate || '').trim(),
              certificateId: String(body.certificateId || '').trim(),
              fileUrl,
              fileType: fileUrl.endsWith('.pdf') ? 'application/pdf' : 'image',
              verificationUrl: String(body.verificationUrl || '').trim(),
              description: String(body.description || '').trim()
            };
            await saveCertificates([certificate, ...certificates]);
            return sendJson(res, 201, { success: true, data: certificate });
          }

          const certificateMatch = urlPath.match(/^\/certificates\/([^/]+)$/);
          if (certificateMatch && req.method === 'PUT') {
            const targetId = decodeURIComponent(certificateMatch[1]);
            const body = await readJsonBody(req);
            const certificates = await loadCertificates();
            const idx = certificates.findIndex((item) => item.id === targetId);
            if (idx === -1) {
              return sendJson(res, 404, { success: false, message: 'Certificate not found.' });
            }

            const current = certificates[idx];
            let fileUrl = current.fileUrl;
            if (body.fileData) {
              const nextFileUrl = await saveCertificateDataUrl(current.id, body.fileData);
              const oldFile = safeResolveUnder(publicCertificatesDir, current.fileUrl, '/assets/certificates');
              if (oldFile && oldFile !== path.resolve(publicCertificatesDir, nextFileUrl.slice('/assets/certificates/'.length))) {
                await fs.unlink(oldFile).catch((err) => {
                  if (err.code !== 'ENOENT') throw err;
                });
              }
              fileUrl = nextFileUrl;
            }
            const updated = {
              ...current,
              title: String(body.title ?? current.title).trim(),
              issuer: String(body.issuer ?? current.issuer).trim(),
              category: String(body.category ?? current.category).trim() || 'Certification',
              completionDate: String(body.completionDate ?? current.completionDate).trim(),
              certificateId: String(body.certificateId ?? current.certificateId).trim(),
              fileUrl,
              fileType: fileUrl.endsWith('.pdf') ? 'application/pdf' : 'image',
              verificationUrl: String(body.verificationUrl ?? current.verificationUrl).trim(),
              description: String(body.description ?? current.description).trim()
            };
            certificates[idx] = updated;
            await saveCertificates(certificates);
            return sendJson(res, 200, { success: true, data: updated });
          }

          if (certificateMatch && req.method === 'DELETE') {
            const targetId = decodeURIComponent(certificateMatch[1]);
            const certificates = await loadCertificates();
            const target = certificates.find((item) => item.id === targetId);
            if (!target) {
              return sendJson(res, 404, { success: false, message: 'Certificate not found.' });
            }
            await saveCertificates(certificates.filter((item) => item.id !== targetId));
            const folderPath = path.resolve(publicCertificatesDir, targetId);
            if (folderPath.startsWith(`${path.resolve(publicCertificatesDir)}${path.sep}`)) {
              await fs.rm(folderPath, { recursive: true, force: true });
            }
            return sendJson(res, 200, { success: true, message: 'Certificate deleted.' });
          }

          return next();
        } catch (err) {
          console.error('[LOCAL_MANAGER]', err);
          return sendJson(res, 500, { success: false, message: err.message || 'Local file update failed.' });
        }
      });
    }
  };
}
