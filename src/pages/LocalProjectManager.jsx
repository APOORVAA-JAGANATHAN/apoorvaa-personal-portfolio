import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  FolderOpen,
  Github,
  ImagePlus,
  Loader2,
  Plus,
  Save,
  Star,
  Terminal,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { formatDisplayDate, validateImageFile } from '../lib/api';
import { LocalSkillsManager } from './LocalSkillsManager';

const PRESET_CATEGORIES = [
  'Full-Stack & Analytics',
  'Web Applications',
  'Frontend & UI/UX',
  'AI & Automation',
  'Academic Project',
  'Mobile & Responsive'
];

const EMPTY_FORM = {
  title: '',
  category: 'Web Applications',
  summary: '',
  description: '',
  technologies: [],
  highlights: [],
  githubUrl: '',
  liveUrl: '',
  completionDate: '',
  status: 'Completed',
  featured: false
};

const GIT_COMMANDS = `git -C .. add portfolio/src/data/projects.json portfolio/src/data/skills.json portfolio/public/projects
git -C .. commit -m "Update portfolio projects and skills"
git -C .. push`;

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Could not read "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

export function LocalProjectManager() {
  const [projects, setProjects] = useState([]);
  const [skillCount, setSkillCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [dashboardSection, setDashboardSection] = useState('overview');
  const [activeProjectCategory, setActiveProjectCategory] = useState('all');
  const [mode, setMode] = useState('list'); // 'list' | 'form'
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [customCategory, setCustomCategory] = useState('');
  const [techInput, setTechInput] = useState('');
  const [highlightInput, setHighlightInput] = useState('');

  // Thumbnail state
  const [existingThumb, setExistingThumb] = useState('');
  const [thumbFile, setThumbFile] = useState(null);
  const [thumbPreview, setThumbPreview] = useState('');
  const [removeThumbnail, setRemoveThumbnail] = useState(false);

  // Screenshots state
  const [existingScreenshots, setExistingScreenshots] = useState([]);
  const [removedImages, setRemovedImages] = useState([]);
  const [queuedScreenshots, setQueuedScreenshots] = useState([]); // { id, file, preview }

  // UI state
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [previewProject, setPreviewProject] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [copiedGit, setCopiedGit] = useState(false);

  const thumbInputRef = useRef(null);
  const screensInputRef = useRef(null);

  const projectCategories = Array.from(
    new Set(projects.map((project) => project.category).filter(Boolean))
  );
  const visibleProjects = [...projects]
    .sort((a, b) => String(b.completionDate || '').localeCompare(String(a.completionDate || '')))
    .filter((project) => activeProjectCategory === 'all' || project.category === activeProjectCategory);

  const loadProjects = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/__local_manager/projects');
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || 'Could not load projects.json');
      setProjects(Array.isArray(json.data) ? json.data : []);
    } catch (err) {
      setError(
        err.message ||
          'Local manager middleware is only available while running `npm run ui:dev`.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
    fetch('/__local_manager/skills')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (Array.isArray(json?.data)) {
          setSkillCount(json.data.reduce((sum, g) => sum + (g.skills?.length || 0), 0));
        }
      })
      .catch(() => {});
  }, []);

  const clearPreviews = () => {
    if (thumbPreview) URL.revokeObjectURL(thumbPreview);
    queuedScreenshots.forEach((s) => URL.revokeObjectURL(s.preview));
  };

  const openAddForm = () => {
    clearPreviews();
    setEditing(null);
    setForm(EMPTY_FORM);
    setCustomCategory('');
    setTechInput('');
    setHighlightInput('');
    setExistingThumb('');
    setThumbFile(null);
    setThumbPreview('');
    setRemoveThumbnail(false);
    setExistingScreenshots([]);
    setRemovedImages([]);
    setQueuedScreenshots([]);
    setError('');
    setNotice('');
    setMode('form');
  };

  const openEditForm = (proj) => {
    clearPreviews();
    setEditing(proj);
    const inPreset = PRESET_CATEGORIES.includes(proj.category);
    setForm({
      title: proj.title || '',
      category: inPreset ? proj.category : '__custom__',
      summary: proj.summary || '',
      description: proj.description || '',
      technologies: Array.isArray(proj.technologies) ? proj.technologies : [],
      highlights: Array.isArray(proj.highlights) ? proj.highlights : [],
      githubUrl: proj.githubUrl || '',
      liveUrl: proj.liveUrl || '',
      completionDate: proj.completionDate || '',
      status: proj.status || 'Completed',
      featured: Boolean(proj.featured)
    });
    setCustomCategory(inPreset ? '' : proj.category || '');
    setTechInput('');
    setHighlightInput('');
    setExistingThumb(proj.thumbnail || '');
    setThumbFile(null);
    setThumbPreview('');
    setRemoveThumbnail(false);
    setExistingScreenshots(Array.isArray(proj.screenshots) ? proj.screenshots : []);
    setRemovedImages([]);
    setQueuedScreenshots([]);
    setError('');
    setNotice('');
    setMode('form');
  };

  const handleField = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const addTech = () => {
    const parts = techInput.split(',').map((s) => s.trim()).filter(Boolean);
    if (!parts.length) return;
    setForm((prev) => ({
      ...prev,
      technologies: Array.from(new Set([...prev.technologies, ...parts]))
    }));
    setTechInput('');
  };

  const addHighlight = () => {
    const t = highlightInput.trim();
    if (!t) return;
    setForm((prev) => ({ ...prev, highlights: [...prev.highlights, t] }));
    setHighlightInput('');
  };

  const handleThumbPick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const errMsg = validateImageFile(file);
    if (errMsg) {
      setError(errMsg);
      e.target.value = '';
      return;
    }
    if (thumbPreview) URL.revokeObjectURL(thumbPreview);
    setError('');
    setThumbFile(file);
    setThumbPreview(URL.createObjectURL(file));
    setRemoveThumbnail(false);
    e.target.value = '';
  };

  const handleThumbRemove = () => {
    if (thumbPreview) URL.revokeObjectURL(thumbPreview);
    setThumbFile(null);
    setThumbPreview('');
    if (existingThumb) {
      setRemoveThumbnail(true);
      setExistingThumb('');
    }
  };

  const handleScreenshotsPick = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const items = [];
    for (const file of files) {
      const errMsg = validateImageFile(file);
      if (errMsg) {
        setError(errMsg);
        e.target.value = '';
        return;
      }
      items.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        preview: URL.createObjectURL(file)
      });
    }
    setError('');
    setQueuedScreenshots((prev) => [...prev, ...items].slice(0, 12));
    e.target.value = '';
  };

  const removeExistingShot = (url) => {
    setExistingScreenshots((prev) => prev.filter((s) => s !== url));
    setRemovedImages((prev) => [...prev, url]);
  };

  const removeQueuedShot = (id) => {
    setQueuedScreenshots((prev) => {
      const hit = prev.find((i) => i.id === id);
      if (hit) URL.revokeObjectURL(hit.preview);
      return prev.filter((i) => i.id !== id);
    });
  };

  const buildPreviewData = () => {
    const finalCat =
      form.category === '__custom__'
        ? customCategory.trim() || 'Web Applications'
        : form.category;
    return {
      title: form.title.trim() || 'Untitled Project',
      category: finalCat,
      summary: form.summary.trim(),
      description: form.description.trim() || form.summary.trim(),
      technologies: form.technologies,
      highlights: form.highlights,
      thumbnail: thumbPreview || existingThumb || queuedScreenshots[0]?.preview || existingScreenshots[0] || '',
      screenshots: [
        ...existingScreenshots,
        ...queuedScreenshots.map((q) => q.preview)
      ],
      githubUrl: form.githubUrl.trim(),
      liveUrl: form.liveUrl.trim(),
      completionDate: form.completionDate,
      status: form.status,
      featured: form.featured
    };
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (form.title.trim().length < 2) {
      setError('Please enter a Project Title.');
      return;
    }
    if (!form.summary.trim() && !form.description.trim()) {
      setError('Please add a project description or short summary.');
      return;
    }
    if (!form.technologies.length) {
      setError('Please add at least one technology used.');
      return;
    }

    const finalCat =
      form.category === '__custom__'
        ? customCategory.trim() || 'Web Applications'
        : form.category;

    setSaving(true);
    try {
      const thumbnailData = thumbFile ? await fileToDataUrl(thumbFile) : undefined;
      const newScreenshotsData = await Promise.all(
        queuedScreenshots.map((q) => fileToDataUrl(q.file))
      );

      const payload = {
        title: form.title.trim(),
        category: finalCat,
        summary: form.summary.trim() || form.description.trim().slice(0, 180),
        description: form.description.trim() || form.summary.trim(),
        technologies: form.technologies,
        highlights: form.highlights,
        githubUrl: form.githubUrl.trim(),
        liveUrl: form.liveUrl.trim(),
        completionDate: form.completionDate,
        status: form.status,
        featured: form.featured,
        thumbnail: existingThumb,
        removeThumbnail,
        thumbnailData,
        screenshots: existingScreenshots,
        removedImages,
        newScreenshotsData
      };

      const endpoint = editing
        ? `/__local_manager/projects/${encodeURIComponent(editing.id || editing.slug)}`
        : '/__local_manager/projects';

      const res = await fetch(endpoint, {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || 'Failed to save project.');

      clearPreviews();
      setNotice(
        editing
          ? `Updated "${json.data.title}" in src/data/projects.json and saved images to public/projects/${json.data.slug}/.`
            : `Added "${json.data.title}" to src/data/projects.json and saved images to public/projects/${json.data.slug}/.`
      );
      await loadProjects();
      setMode('list');
      setEditing(null);
    } catch (err) {
      setError(err.message || 'Could not write project files.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setError('');
    try {
      const res = await fetch(
        `/__local_manager/projects/${encodeURIComponent(deleteTarget.id || deleteTarget.slug)}`,
        { method: 'DELETE' }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || 'Delete failed.');
      setNotice(`Deleted "${deleteTarget.title}" from projects.json and removed its image folder.`);
      setDeleteTarget(null);
      await loadProjects();
    } catch (err) {
      setError(err.message || 'Could not delete project.');
      setDeleteTarget(null);
    }
  };

  const copyGitCmds = async () => {
    try {
      await navigator.clipboard.writeText(GIT_COMMANDS);
      setCopiedGit(true);
      setTimeout(() => setCopiedGit(false), 1800);
    } catch {
      // ignore
    }
  };

  const activeThumb = thumbPreview || existingThumb;

  return (
    <div className="graph-paper" style={{ minHeight: '100vh', paddingBottom: '4rem' }}>
      <div className="paper-grain" aria-hidden="true" />

      {/* Top Dev-Only Bar */}
      <header className="site-header">
        <div className="container nav-inner">
          <Link to="/" className="brand-mark">
            <span className="brand-stamp" aria-hidden="true">A</span>
            <span>LOCAL PROJECT MANAGER</span>
          </Link>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span className="tech-tag" style={{ background: 'var(--red)', color: '#fff', borderColor: 'var(--red)' }}>
              DEV ONLY — NOT DEPLOYED
            </span>
            <Link to="/" className="btn-editorial btn-secondary" style={{ padding: '0.45rem 0.9rem' }}>
              <ArrowLeft size={14} />
              View Portfolio
            </Link>
          </div>
        </div>
      </header>

      <main className="container" style={{ paddingTop: '2.2rem', maxWidth: '1120px' }}>
        {/* Header & Git/Vercel Helper */}
        <div className="admin-panel" style={{ marginBottom: '1.6rem' }}>
          <div className="admin-panel-head" style={{ marginBottom: '1rem' }}>
            <div>
              <span className="kicker">
                <span className="kicker-dot pulse" />
                Projects &amp; Skills &bull; Local JSON
              </span>
              <h1 className="admin-panel-title" style={{ fontSize: 'clamp(1.85rem, 3.6vw, 2.7rem)' }}>
                LOCAL PORTFOLIO MANAGER
              </h1>
              <p style={{ margin: '0.45rem 0 0', fontSize: '0.9rem', color: 'var(--ink-muted)' }}>
                Projects and skills are saved to JSON files in <code>src/data/</code>, and uploaded project images are copied into <code>public/projects/</code>.
              </p>
            </div>
            {dashboardSection === 'projects' && mode === 'list' && (
              <button type="button" className="btn-editorial btn-primary" onClick={openAddForm}>
                <Plus size={16} />
                Add Project
              </button>
            )}
          </div>

          <div className="git-helper-box">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
              <Terminal size={14} color="#ef3333" />
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                After Previewing — Push to GitHub for Vercel Redeploy
              </span>
              <button type="button" className="copy-mini-btn" style={{ marginLeft: 'auto', color: '#0f0f0f' }} onClick={copyGitCmds}>
                {copiedGit ? <Check size={12} /> : <Copy size={12} />}
                {copiedGit ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre>{GIT_COMMANDS}</pre>
          </div>
        </div>

        <nav className="manager-section-nav" aria-label="Management sections">
          {[
            ['overview', 'Overview'],
            ['projects', 'Manage Projects'],
            ['skills', 'Manage Skills']
          ].map(([id, label]) => (
            <button
              type="button"
              key={id}
              className={`filter-pill ${dashboardSection === id ? 'active' : ''}`}
              aria-current={dashboardSection === id ? 'page' : undefined}
              onClick={() => {
                setDashboardSection(id);
                if (id === 'projects') setMode('list');
                setError('');
              }}
            >
              {label}
            </button>
          ))}
          <Link to="/" className="btn-editorial btn-secondary manager-preview-link">
            <ExternalLink size={14} /> Preview Portfolio
          </Link>
        </nav>

        {error && (
          <div className="form-feedback error" role="alert" style={{ marginBottom: '1.25rem' }}>
            <div className="form-feedback-head"><AlertCircle size={16} /><span>Error</span></div>
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="form-feedback success" role="status" style={{ marginBottom: '1.25rem' }}>
            <div className="form-feedback-head"><CheckCircle2 size={16} /><span>Saved to Disk</span></div>
            <span>{notice}</span>
          </div>
        )}

        {dashboardSection === 'overview' && (
          <section className="manager-overview" aria-label="Dashboard overview">
            <div className="manager-stat-grid">
              <article className="admin-kpi-card"><span>Projects</span><strong>{projects.length}</strong></article>
              <article className="admin-kpi-card accent"><span>Featured</span><strong>{projects.filter((project) => project.featured).length}</strong></article>
              <article className="admin-kpi-card"><span>Skills</span><strong>{skillCount}</strong></article>
              <Link to="/admin" className="admin-kpi-card"><span>Certificates</span><strong>Online</strong></Link>
            </div>
            <div className="admin-panel manager-quick-actions">
              <div>
                <span className="kicker"><span className="kicker-dot" />Local JSON Workflow</span>
                <h2 className="admin-panel-title">YOUR PROJECTS &amp; SKILLS, UP TO DATE</h2>
                <p>Project and skill changes are saved locally to JSON files. Certificate uploads are managed separately through the authenticated online dashboard.</p>
              </div>
              <div className="manager-action-buttons">
                <button type="button" className="btn-editorial btn-primary" onClick={() => { setDashboardSection('projects'); openAddForm(); }}>
                  <Plus size={15} /> Add Project
                </button>
                <button type="button" className="btn-editorial btn-secondary" onClick={() => setDashboardSection('skills')}>
                  <Plus size={15} /> Manage Skills
                </button>
                <Link to="/admin" className="btn-editorial btn-secondary"><Plus size={15} /> Manage Certificates</Link>
              </div>
            </div>
          </section>
        )}

        {/* LIST VIEW */}
        {dashboardSection === 'projects' && mode === 'list' && (
          <div className="admin-panel">
            <div className="admin-panel-head">
              <h2 className="admin-panel-title" style={{ fontSize: '1.5rem' }}>
                ALL PROJECTS ({visibleProjects.length}{activeProjectCategory !== 'all' ? ` / ${projects.length}` : ''})
              </h2>
              <div className="works-filter-bar" role="group" aria-label="Filter projects by category">
                <button
                  type="button"
                  className={`filter-pill ${activeProjectCategory === 'all' ? 'active' : ''}`}
                  aria-pressed={activeProjectCategory === 'all'}
                  onClick={() => setActiveProjectCategory('all')}
                >
                  All
                </button>
                {projectCategories.map((category) => (
                  <button
                    type="button"
                    key={category}
                    className={`filter-pill ${activeProjectCategory === category ? 'active' : ''}`}
                    aria-pressed={activeProjectCategory === category}
                    onClick={() => setActiveProjectCategory(category)}
                  >
                    {category}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: 'var(--ink-muted)' }}>
                <Loader2 size={18} className="spin-icon" />
                Loading projects.json...
              </div>
            ) : projects.length === 0 ? (
              <div className="works-state-box">
                <FolderOpen size={24} />
                <div>
                  <strong>No projects yet</strong>
                  <p>Click &ldquo;Add New Project&rdquo; to upload your first project.</p>
                </div>
              </div>
            ) : visibleProjects.length === 0 ? (
              <div className="works-state-box">
                <FolderOpen size={24} />
                <div>
                  <strong>No projects in this category</strong>
                  <p>Choose another category to view projects.</p>
                </div>
              </div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Thumbnail</th>
                      <th>Project</th>
                      <th>Category &amp; Date</th>
                      <th>Status</th>
                      <th>Featured</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleProjects.map((p) => (
                      <tr key={p.id || p.slug}>
                        <td style={{ width: '98px' }}>
                          {p.thumbnail ? (
                            <img
                              src={p.thumbnail}
                              alt={p.title}
                              style={{ width: '82px', height: '50px', objectFit: 'cover', border: '1px solid var(--ink)' }}
                            />
                          ) : (
                            <div className="admin-thumb-empty">No Img</div>
                          )}
                        </td>
                        <td>
                          <strong>{p.title}</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                            {(p.technologies || []).slice(0, 4).join(' · ')} &bull; {(p.screenshots || []).length} screenshots
                          </div>
                        </td>
                        <td>
                          <span className="tech-tag">{p.category || 'Project'}</span>
                          {p.completionDate && (
                            <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginTop: '0.2rem' }}>
                              {formatDisplayDate(p.completionDate)}
                            </div>
                          )}
                        </td>
                        <td><span className="tech-tag">{p.status || 'Completed'}</span></td>
                        <td>
                          {p.featured ? (
                            <span className="tech-tag" style={{ background: 'var(--red)', color: '#fff', borderColor: 'var(--red)' }}>
                              <Star size={11} fill="currentColor" /> Featured
                            </span>
                          ) : (
                            <span style={{ color: 'var(--ink-muted)', fontSize: '0.8rem' }}>—</span>
                          )}
                        </td>
                        <td>
                          <div className="table-actions">
                            <button
                              type="button"
                              className="copy-mini-btn"
                              onClick={() => setPreviewProject(p)}
                            >
                              <Eye size={12} /> Preview
                            </button>
                            <Link to={`/projects/${p.slug}`} className="copy-mini-btn">
                              <ExternalLink size={12} /> Open
                            </Link>
                            <button type="button" className="copy-mini-btn" onClick={() => openEditForm(p)}>
                              <Edit3 size={12} /> Edit
                            </button>
                            <button
                              type="button"
                              className="copy-mini-btn danger"
                              onClick={() => setDeleteTarget(p)}
                            >
                              <Trash2 size={12} /> Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ADD / EDIT FORM */}
        {dashboardSection === 'projects' && mode === 'form' && (
          <form className="admin-panel" onSubmit={handleSave} noValidate>
            <div className="admin-panel-head">
              <div>
                <span className="kicker">
                  <span className="kicker-dot" />
                  {editing ? `Editing: ${editing.slug}` : 'New Static Project Entry'}
                </span>
                <h2 className="admin-panel-title">
                  {editing ? 'EDIT PROJECT' : 'ADD NEW PROJECT'}
                </h2>
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-editorial btn-secondary"
                  onClick={() => setPreviewProject(buildPreviewData())}
                >
                  <Eye size={15} />
                  Preview Before Publishing
                </button>
                <button
                  type="button"
                  className="btn-editorial btn-secondary"
                  onClick={() => {
                    clearPreviews();
                    setMode('list');
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>

            <div className="admin-form-grid">
              <div className="form-field span-2">
                <label htmlFor="m-title">Project Title *</label>
                <input
                  id="m-title"
                  name="title"
                  type="text"
                  placeholder="e.g. Task Flow Web App"
                  value={form.title}
                  onChange={handleField}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="m-cat">Project Category *</label>
                <select id="m-cat" name="category" value={form.category} onChange={handleField}>
                  {PRESET_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                  <option value="__custom__">+ Custom Category...</option>
                </select>
              </div>

              {form.category === '__custom__' ? (
                <div className="form-field">
                  <label htmlFor="m-cat-custom">Custom Category Name *</label>
                  <input
                    id="m-cat-custom"
                    type="text"
                    placeholder="e.g. Data Visualization"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                  />
                </div>
              ) : (
                <div className="form-field">
                  <label htmlFor="m-date">Completion Date</label>
                  <input
                    id="m-date"
                    name="completionDate"
                    type="date"
                    value={form.completionDate}
                    onChange={handleField}
                  />
                </div>
              )}

              {form.category === '__custom__' && (
                <div className="form-field">
                  <label htmlFor="m-date-2">Completion Date</label>
                  <input
                    id="m-date-2"
                    name="completionDate"
                    type="date"
                    value={form.completionDate}
                    onChange={handleField}
                  />
                </div>
              )}

              <div className="form-field span-2">
                <label htmlFor="m-summary">Short Description (Shown on Portfolio Card) *</label>
                <textarea
                  id="m-summary"
                  name="summary"
                  rows={2}
                  style={{ minHeight: '76px' }}
                  placeholder="1–2 sentence overview..."
                  value={form.summary}
                  onChange={handleField}
                />
              </div>

              <div className="form-field span-2">
                <label htmlFor="m-desc">Full Project Description (Shown on Details Page)</label>
                <textarea
                  id="m-desc"
                  name="description"
                  rows={5}
                  placeholder="Full overview, architecture, goals, and key decisions..."
                  value={form.description}
                  onChange={handleField}
                />
              </div>

              <div className="form-field span-2">
                <label htmlFor="m-tech">Technologies Used *</label>
                <div className="chip-input-row">
                  <input
                    id="m-tech"
                    type="text"
                    placeholder="Type e.g. React.js, Tailwind, Node.js and press Enter or Add"
                    value={techInput}
                    onChange={(e) => setTechInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addTech();
                      }
                    }}
                  />
                  <button type="button" className="btn-editorial btn-secondary" onClick={addTech}>
                    <Plus size={15} /> Add
                  </button>
                </div>
                {form.technologies.length > 0 && (
                  <div className="chip-list">
                    {form.technologies.map((tech) => (
                      <span className="chip-removable" key={tech}>
                        {tech}
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              technologies: prev.technologies.filter((t) => t !== tech)
                            }))
                          }
                          aria-label={`Remove ${tech}`}
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="form-field span-2">
                <label htmlFor="m-hl">Key Highlights (Optional)</label>
                <div className="chip-input-row">
                  <input
                    id="m-hl"
                    type="text"
                    placeholder="Add a key feature bullet"
                    value={highlightInput}
                    onChange={(e) => setHighlightInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addHighlight();
                      }
                    }}
                  />
                  <button type="button" className="btn-editorial btn-secondary" onClick={addHighlight}>
                    <Plus size={15} /> Add
                  </button>
                </div>
                {form.highlights.length > 0 && (
                  <ul className="admin-feature-list">
                    {form.highlights.map((h, i) => (
                      <li key={i}>
                        <span>{h}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              highlights: prev.highlights.filter((_, idx) => idx !== i)
                            }))
                          }
                        >
                          <Trash2 size={13} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Thumbnail Upload */}
              <div className="form-field">
                <label htmlFor="m-thumbnail">Project Thumbnail (JPG, PNG, WebP)</label>
                <div className="upload-drop-box">
                  {activeThumb ? (
                    <div className="upload-preview-single">
                      <img src={activeThumb} alt="Thumbnail preview" />
                      <div className="upload-preview-actions">
                        <button type="button" className="copy-mini-btn" onClick={() => thumbInputRef.current?.click()}>
                          <Upload size={12} /> Replace
                        </button>
                        <button type="button" className="copy-mini-btn danger" onClick={handleThumbRemove}>
                          <Trash2 size={12} /> Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" className="upload-trigger-btn" onClick={() => thumbInputRef.current?.click()}>
                      <ImagePlus size={22} />
                      <span>Upload Thumbnail</span>
                      <small>Saved into public/projects/&lt;slug&gt;/</small>
                    </button>
                  )}
                  <input
                    id="m-thumbnail"
                    ref={thumbInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    hidden
                    onChange={handleThumbPick}
                  />
                </div>
              </div>

              {/* Multiple Screenshots Upload */}
              <div className="form-field">
                <label htmlFor="m-screenshots">Multiple Project Screenshots (JPG, PNG, WebP)</label>
                <div className="upload-drop-box">
                  <button
                    type="button"
                    className="upload-trigger-btn"
                    style={{ padding: '1rem' }}
                    onClick={() => screensInputRef.current?.click()}
                  >
                    <Upload size={18} />
                    <span>Add Screenshots</span>
                    <small>Multi-select up to 12 images</small>
                  </button>
                  <input
                    id="m-screenshots"
                    ref={screensInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    hidden
                    onChange={handleScreenshotsPick}
                  />

                  {(existingScreenshots.length > 0 || queuedScreenshots.length > 0) && (
                    <div className="upload-multi-grid">
                      {existingScreenshots.map((url) => (
                        <div className="upload-multi-tile" key={url}>
                          <img src={url} alt="Existing screenshot" />
                          <button
                            type="button"
                            className="mini-icon-btn danger queued-remove"
                            onClick={() => removeExistingShot(url)}
                            title="Remove screenshot"
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      ))}
                      {queuedScreenshots.map((q) => (
                        <div className="upload-multi-tile queued" key={q.id}>
                          <img src={q.preview} alt="Queued screenshot" />
                          <span className="queued-tag">NEW</span>
                          <button
                            type="button"
                            className="mini-icon-btn danger queued-remove"
                            onClick={() => removeQueuedShot(q.id)}
                            title="Remove queued image"
                          >
                            <X size={11} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="m-gh">GitHub Repository URL (Optional)</label>
                <input
                  id="m-gh"
                  name="githubUrl"
                  type="url"
                  placeholder="https://github.com/..."
                  value={form.githubUrl}
                  onChange={handleField}
                />
              </div>

              <div className="form-field">
                <label htmlFor="m-status">Project Status</label>
                <select id="m-status" name="status" value={form.status} onChange={handleField}>
                  <option value="Completed">Completed</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Archived">Archived</option>
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="m-live">Live Demo URL (Optional)</label>
                <input
                  id="m-live"
                  name="liveUrl"
                  type="url"
                  placeholder="https://..."
                  value={form.liveUrl}
                  onChange={handleField}
                />
              </div>

              <div className="form-field span-2">
                <label className="featured-toggle-box">
                  <input
                    type="checkbox"
                    name="featured"
                    checked={form.featured}
                    onChange={handleField}
                  />
                  <Star size={16} fill={form.featured ? '#d92323' : 'none'} color="#d92323" />
                  <span>
                    <strong>Featured Project</strong>
                    <small style={{ display: 'block', color: 'var(--ink-muted)', fontWeight: 400 }}>
                      Highlight this project at the top of Selected Works
                    </small>
                  </span>
                </label>
              </div>
            </div>

            <div className="form-submit-row">
              <span className="form-note">
                Writes directly to <code>src/data/projects.json</code> &amp; <code>public/projects/</code>.
              </span>
              <button type="submit" className="btn-editorial btn-primary" disabled={saving}>
                {saving ? <Loader2 size={15} className="spin-icon" /> : <Save size={15} />}
                {saving ? 'Saving Files...' : editing ? 'Save Changes' : 'Publish to Portfolio'}
              </button>
            </div>
          </form>
        )}

        {dashboardSection === 'skills' && (
          <LocalSkillsManager onCountChange={setSkillCount} />
        )}

      </main>

      {/* PREVIEW MODAL */}
      {previewProject && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => setPreviewProject(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', letterSpacing: '0.12em' }}>
                LIVE CARD PREVIEW
              </span>
              <button type="button" className="modal-close-btn" onClick={() => setPreviewProject(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              {previewProject.thumbnail && (
                <img
                  src={previewProject.thumbnail}
                  alt={previewProject.title}
                  className="modal-preview-img"
                />
              )}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '0.7rem' }}>
                <span className="tech-tag tech-tag-dark">{previewProject.category}</span>
                {previewProject.featured && (
                  <span className="tech-tag" style={{ background: 'var(--red)', color: '#fff', borderColor: 'var(--red)' }}>
                    <Star size={11} fill="currentColor" /> Featured
                  </span>
                )}
                {previewProject.completionDate && (
                  <span className="tech-tag">
                    <Calendar size={12} /> {formatDisplayDate(previewProject.completionDate)}
                  </span>
                )}
              </div>
              <h3 style={{ margin: '0 0 0.6rem', fontFamily: 'var(--font-display)', fontSize: '2rem', textTransform: 'uppercase' }}>
                {previewProject.title}
              </h3>
              <p style={{ color: 'var(--ink-soft)' }}>{previewProject.summary || previewProject.description}</p>
              <div className="project-tech-list" style={{ marginBottom: '1rem' }}>
                {(previewProject.technologies || []).map((t) => (
                  <span className="tech-tag" key={t}>{t}</span>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                {previewProject.liveUrl && (
                  <span className="btn-editorial btn-primary"><ExternalLink size={14} /> Live Demo</span>
                )}
                {previewProject.githubUrl && (
                  <span className="btn-editorial btn-secondary"><Github size={14} /> GitHub</span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRM MODAL */}
      {deleteTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => setDeleteTarget(null)}>
          <div className="modal-sheet" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', letterSpacing: '0.12em' }}>
                CONFIRM DELETE
              </span>
              <button type="button" className="modal-close-btn" onClick={() => setDeleteTarget(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <p style={{ marginTop: 0 }}>
                Delete <strong>&ldquo;{deleteTarget.title}&rdquo;</strong> from <code>projects.json</code> and remove its assets folder?
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.4rem' }}>
                <button type="button" className="btn-editorial btn-secondary" onClick={() => setDeleteTarget(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-editorial btn-primary"
                  style={{ background: 'var(--red)' }}
                  onClick={confirmDelete}
                >
                  <Trash2 size={15} /> Delete Project
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default LocalProjectManager;
