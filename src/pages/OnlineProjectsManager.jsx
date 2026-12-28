import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  Download,
  Edit3,
  ExternalLink,
  FolderOpen,
  ImagePlus,
  Loader2,
  Plus,
  Save,
  Star,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import staticProjects from '../data/projects.json';
import { formatDisplayDate } from '../lib/api';
import {
  getProjectImageExt,
  getPublicProjectImageUrl,
  hasValidImageSignature,
  normalizeSupabaseProject,
  slugifyProjectTitle,
  sortProjectsLatest
} from '../lib/projects';
import {
  PROJECT_BUCKET,
  PROJECT_MAX_BYTES,
  PROJECT_MIME_TYPES,
  supabase
} from '../lib/supabase';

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
  customCategory: '',
  summary: '',
  description: '',
  technologies: [],
  highlights: [],
  github_url: '',
  live_url: '',
  completion_date: '',
  status: 'Completed',
  featured: false,
  published: true
};

function getErrorMessage(err) {
  return err?.message || 'The project operation failed.';
}

export function OnlineProjectsManager({ session }) {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('All');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [techInput, setTechInput] = useState('');
  const [highlightInput, setHighlightInput] = useState('');

  // Thumbnail state
  const [existingThumbPath, setExistingThumbPath] = useState('');
  const [existingThumbUrl, setExistingThumbUrl] = useState('');
  const [thumbFile, setThumbFile] = useState(null);
  const [thumbPreview, setThumbPreview] = useState('');
  const [removeThumb, setRemoveThumb] = useState(false);

  // Screenshots state
  const [existingShotPaths, setExistingShotPaths] = useState([]);
  const [existingShotUrls, setExistingShotUrls] = useState([]);
  const [removedShotPaths, setRemovedShotPaths] = useState([]);
  const [queuedShots, setQueuedShots] = useState([]); // { id, file, preview }

  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const thumbInputRef = useRef(null);
  const shotsInputRef = useRef(null);

  const loadProjects = async () => {
    if (!supabase) return;
    setLoading(true);
    setError('');
    try {
      const { data, error: queryError } = await supabase
        .from('projects')
        .select('*')
        .order('completion_date', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false });
      if (queryError) throw queryError;
      setProjects(sortProjectsLatest((data || []).map(normalizeSupabaseProject)));
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, [session?.user?.id]);

  const clearPreviews = () => {
    if (thumbPreview) URL.revokeObjectURL(thumbPreview);
    queuedShots.forEach((s) => URL.revokeObjectURL(s.preview));
  };

  const resetForm = () => {
    clearPreviews();
    setEditing(null);
    setForm(EMPTY_FORM);
    setTechInput('');
    setHighlightInput('');
    setExistingThumbPath('');
    setExistingThumbUrl('');
    setThumbFile(null);
    setThumbPreview('');
    setRemoveThumb(false);
    setExistingShotPaths([]);
    setExistingShotUrls([]);
    setRemovedShotPaths([]);
    setQueuedShots([]);
    setError('');
    setFormOpen(false);
  };

  const startAdd = () => {
    resetForm();
    setNotice('');
    setFormOpen(true);
  };

  const startEdit = (proj) => {
    resetForm();
    const inPreset = PRESET_CATEGORIES.includes(proj.category);
    setEditing(proj);
    setForm({
      title: proj.title || '',
      category: inPreset ? proj.category : '__custom__',
      customCategory: inPreset ? '' : proj.category || '',
      summary: proj.summary || '',
      description: proj.description || '',
      technologies: Array.isArray(proj.technologies) ? proj.technologies : [],
      highlights: Array.isArray(proj.highlights) ? proj.highlights : [],
      github_url: proj.githubUrl || '',
      live_url: proj.liveUrl || '',
      completion_date: proj.completionDate ? String(proj.completionDate).slice(0, 10) : '',
      status: proj.status || 'Completed',
      featured: Boolean(proj.featured),
      published: proj.published !== undefined ? Boolean(proj.published) : true
    });
    setExistingThumbPath(proj.thumbnailPath || '');
    setExistingThumbUrl(proj.thumbnailUrl || '');
    setExistingShotPaths(Array.isArray(proj.screenshotPaths) ? proj.screenshotPaths : []);
    setExistingShotUrls(Array.isArray(proj.screenshotUrls) ? proj.screenshotUrls : []);
    setNotice('');
    setFormOpen(true);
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
    const trimmed = highlightInput.trim();
    if (!trimmed) return;
    setForm((prev) => ({ ...prev, highlights: [...prev.highlights, trimmed] }));
    setHighlightInput('');
  };

  const validateSelectedImage = (nextFile) => {
    if (!PROJECT_MIME_TYPES.includes(nextFile.type)) {
      return `"${nextFile.name}" is not supported. Choose JPG, PNG, or WebP.`;
    }
    if (nextFile.size > PROJECT_MAX_BYTES) {
      return `"${nextFile.name}" exceeds the 8 MB limit.`;
    }
    return '';
  };

  const handleThumbPick = (e) => {
    const nextFile = e.target.files?.[0];
    e.target.value = '';
    if (!nextFile) return;
    const msg = validateSelectedImage(nextFile);
    if (msg) {
      setError(msg);
      return;
    }
    if (thumbPreview) URL.revokeObjectURL(thumbPreview);
    setError('');
    setThumbFile(nextFile);
    setThumbPreview(URL.createObjectURL(nextFile));
    setRemoveThumb(false);
  };

  const handleThumbRemove = () => {
    if (thumbPreview) URL.revokeObjectURL(thumbPreview);
    setThumbFile(null);
    setThumbPreview('');
    setExistingThumbUrl('');
    if (existingThumbPath) {
      setRemoveThumb(true);
    }
  };

  const handleShotsPick = (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    const items = [];
    for (const f of files) {
      const msg = validateSelectedImage(f);
      if (msg) {
        setError(msg);
        return;
      }
      items.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file: f,
        preview: URL.createObjectURL(f)
      });
    }
    setError('');
    setQueuedShots((prev) => [...prev, ...items].slice(0, 12));
  };

  const removeExistingShotPath = (storagePath) => {
    setExistingShotPaths((prev) => prev.filter((p) => p !== storagePath));
    setRemovedShotPaths((prev) => [...prev, storagePath]);
  };

  const removeExistingShotUrl = (url) => {
    setExistingShotUrls((prev) => prev.filter((u) => u !== url));
  };

  const removeQueuedShot = (id) => {
    setQueuedShots((prev) => {
      const hit = prev.find((item) => item.id === id);
      if (hit) URL.revokeObjectURL(hit.preview);
      return prev.filter((item) => item.id !== id);
    });
  };

  const uploadImage = async (file, folder) => {
    const path = `${session.user.id}/${folder}/${crypto.randomUUID()}.${getProjectImageExt(file.type)}`;
    const { error: uploadError } = await supabase.storage
      .from(PROJECT_BUCKET)
      .upload(path, file, {
        cacheControl: '3600',
        contentType: file.type,
        upsert: false
      });
    if (uploadError) throw uploadError;
    return path;
  };

  const saveProject = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');

    const title = form.title.trim();
    const category =
      form.category === '__custom__' ? form.customCategory.trim() : form.category.trim();

    if (title.length < 2) {
      setError('Enter a project title (at least 2 characters).');
      return;
    }
    if (!category) {
      setError('Choose or enter a project category.');
      return;
    }
    if (!form.summary.trim() && !form.description.trim()) {
      setError('Add a short summary or full project description.');
      return;
    }
    if (form.github_url.trim() && !/^https?:\/\//i.test(form.github_url.trim())) {
      setError('GitHub URL must begin with http:// or https://.');
      return;
    }
    if (form.live_url.trim() && !/^https?:\/\//i.test(form.live_url.trim())) {
      setError('Live Demo URL must begin with http:// or https://.');
      return;
    }
    if (thumbFile && !(await hasValidImageSignature(thumbFile))) {
      setError('Selected thumbnail file content does not match its declared image type.');
      return;
    }
    for (const q of queuedShots) {
      if (!(await hasValidImageSignature(q.file))) {
        setError(`"${q.file.name}" content does not match its declared image type.`);
        return;
      }
    }

    setSaving(true);
    const uploadedPaths = [];
    let recordSaved = false;

    try {
      const baseSlug = editing?.slug || slugifyProjectTitle(title) || `project-${Date.now()}`;
      const slugTaken = !editing && projects.some((p) => p.slug === baseSlug);
      const slug = slugTaken ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

      let nextThumbPath = removeThumb ? null : (existingThumbPath || null);
      let nextThumbUrl = removeThumb ? null : (existingThumbUrl || null);
      const oldThumbToCleanup = [];

      if (removeThumb && editing?.thumbnailPath) {
        oldThumbToCleanup.push(editing.thumbnailPath);
      }
      if (thumbFile) {
        const uploadedThumb = await uploadImage(thumbFile, slug);
        uploadedPaths.push(uploadedThumb);
        if (editing?.thumbnailPath) {
          oldThumbToCleanup.push(editing.thumbnailPath);
        }
        nextThumbPath = uploadedThumb;
        nextThumbUrl = null;
      }

      const uploadedShots = [];
      for (const q of queuedShots) {
        const p = await uploadImage(q.file, slug);
        uploadedPaths.push(p);
        uploadedShots.push(p);
      }

      const nextShotPaths = [...existingShotPaths, ...uploadedShots];
      const nextShotUrls = [...existingShotUrls];

      const record = {
        slug,
        title,
        category,
        summary: form.summary.trim() || form.description.trim().slice(0, 180),
        description: form.description.trim() || form.summary.trim(),
        technologies: form.technologies,
        highlights: form.highlights,
        thumbnail_path: nextThumbPath,
        thumbnail_url: nextThumbUrl,
        screenshot_paths: nextShotPaths,
        screenshot_urls: nextShotUrls,
        github_url: form.github_url.trim() || null,
        live_url: form.live_url.trim() || null,
        completion_date: form.completion_date || null,
        status: form.status || 'Completed',
        featured: Boolean(form.featured),
        published: Boolean(form.published),
        updated_at: new Date().toISOString()
      };

      const result = editing
        ? await supabase.from('projects').update(record).eq('id', editing.id).select().single()
        : await supabase.from('projects').insert(record).select().single();

      if (result.error) throw result.error;
      recordSaved = true;

      const pathsToRemove = Array.from(
        new Set([...oldThumbToCleanup, ...removedShotPaths])
      ).filter((p) => p && p !== nextThumbPath && !nextShotPaths.includes(p));

      let cleanupWarning = '';
      if (pathsToRemove.length > 0) {
        const { error: rmError } = await supabase.storage
          .from(PROJECT_BUCKET)
          .remove(pathsToRemove);
        if (rmError) {
          cleanupWarning = ` Previous image cleanup failed: ${rmError.message}`;
        }
      }

      const normalized = normalizeSupabaseProject(result.data);
      setProjects((current) => {
        const next = editing
          ? current.map((item) => (item.id === normalized.id ? normalized : item))
          : [normalized, ...current];
        return sortProjectsLatest(next);
      });
      setNotice(`${editing ? 'Project updated.' : 'Project added and published.'}${cleanupWarning}`);
      resetForm();
    } catch (saveError) {
      if (uploadedPaths.length > 0 && !recordSaved) {
        await supabase.storage.from(PROJECT_BUCKET).remove(uploadedPaths).catch(() => {});
      }
      setError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setError('');
    setNotice('');
    try {
      const { error: delError } = await supabase
        .from('projects')
        .delete()
        .eq('id', deleteTarget.id)
        .select('id')
        .single();
      if (delError) throw delError;

      const paths = Array.from(
        new Set([
          ...(deleteTarget.thumbnailPath ? [deleteTarget.thumbnailPath] : []),
          ...(Array.isArray(deleteTarget.screenshotPaths) ? deleteTarget.screenshotPaths : [])
        ])
      );
      let cleanupNote = '';
      if (paths.length > 0) {
        const { error: rmError } = await supabase.storage.from(PROJECT_BUCKET).remove(paths);
        if (rmError) {
          cleanupNote = ` Storage cleanup warning: ${rmError.message}`;
        }
      }

      setProjects((current) => current.filter((p) => p.id !== deleteTarget.id));
      setDeleteTarget(null);
      setNotice(`Deleted "${deleteTarget.title}" from Supabase.${cleanupNote}`);
    } catch (delError) {
      setError(getErrorMessage(delError));
      setDeleteTarget(null);
    }
  };

  const importStarterProjects = async () => {
    if (!supabase || !Array.isArray(staticProjects) || staticProjects.length === 0) return;
    setImporting(true);
    setError('');
    setNotice('');
    try {
      const existingSlugs = new Set(projects.map((p) => p.slug));
      const toInsert = staticProjects
        .filter((p) => p?.slug && !existingSlugs.has(p.slug))
        .map((p) => ({
          slug: p.slug,
          title: p.title,
          category: p.category || 'Web Applications',
          summary: p.summary || '',
          description: p.description || p.summary || '',
          technologies: Array.isArray(p.technologies) ? p.technologies : [],
          highlights: Array.isArray(p.highlights) ? p.highlights : [],
          thumbnail_path: null,
          thumbnail_url: p.thumbnail || null,
          screenshot_paths: [],
          screenshot_urls: Array.isArray(p.screenshots) ? p.screenshots : [],
          github_url: p.githubUrl || null,
          live_url: p.liveUrl || null,
          completion_date: p.completionDate || null,
          status: p.status || 'Completed',
          featured: Boolean(p.featured),
          published: true
        }));

      if (toInsert.length === 0) {
        setNotice('All starter projects from projects.json already exist in Supabase.');
        return;
      }

      const { error: insertError } = await supabase.from('projects').insert(toInsert);
      if (insertError) throw insertError;
      await loadProjects();
      setNotice(`Imported ${toInsert.length} starter ${toInsert.length === 1 ? 'project' : 'projects'} from projects.json without overwriting existing entries.`);
    } catch (importError) {
      setError(getErrorMessage(importError));
    } finally {
      setImporting(false);
    }
  };

  const categories = useMemo(
    () => ['All', ...new Set(projects.map((p) => p.category).filter(Boolean))],
    [projects]
  );
  const visibleProjects = projects.filter(
    (p) => activeCategory === 'All' || p.category === activeCategory
  );

  const missingStarterCount = useMemo(() => {
    const existingSlugs = new Set(projects.map((p) => p.slug));
    return (Array.isArray(staticProjects) ? staticProjects : []).filter(
      (p) => p?.slug && !existingSlugs.has(p.slug)
    ).length;
  }, [projects]);

  const activeThumbPreview =
    thumbPreview ||
    (!removeThumb && existingThumbPath ? getPublicProjectImageUrl(existingThumbPath) : '') ||
    (!removeThumb ? existingThumbUrl : '');

  return (
    <section aria-label="Online Projects Manager">
      <section className="admin-panel online-manager-intro">
        <div>
          <span className="kicker"><span className="kicker-dot" />Supabase Storage &amp; Database</span>
          <h1 className="admin-panel-title">PROJECTS COLLECTION</h1>
          <p>Published projects appear live on the portfolio immediately, persisting across refreshes and redeploys.</p>
        </div>
        {!formOpen && (
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            {missingStarterCount > 0 && (
              <button
                type="button"
                className="btn-editorial btn-secondary"
                disabled={importing}
                onClick={importStarterProjects}
              >
                {importing ? <Loader2 size={15} className="spin-icon" /> : <Download size={15} />}
                Import {missingStarterCount} Starter {missingStarterCount === 1 ? 'Project' : 'Projects'}
              </button>
            )}
            <button type="button" className="btn-editorial btn-primary" onClick={startAdd}>
              <Plus size={15} /> Add project
            </button>
          </div>
        )}
      </section>

      {error && (
        <div className="form-feedback error online-manager-feedback" role="alert">
          <AlertCircle size={16} />{error}
        </div>
      )}
      {notice && (
        <div className="form-feedback success online-manager-feedback" role="status">
          {notice}
        </div>
      )}

      {formOpen && (
        <form className="admin-panel online-certificate-form" onSubmit={saveProject} noValidate>
          <div className="admin-panel-head">
            <div>
              <span className="kicker"><span className="kicker-dot" />{editing ? `Editing: ${editing.slug}` : 'New project'}</span>
              <h2 className="admin-panel-title">{editing ? 'EDIT PROJECT' : 'ADD PROJECT'}</h2>
            </div>
            <button type="button" className="btn-editorial btn-secondary" onClick={resetForm}>Cancel</button>
          </div>

          <div className="admin-form-grid">
            <div className="form-field span-2">
              <label htmlFor="online-proj-title">Project title *</label>
              <input id="online-proj-title" name="title" value={form.title} onChange={handleField} required />
            </div>

            <div className="form-field">
              <label htmlFor="online-proj-category">Category *</label>
              <select id="online-proj-category" name="category" value={form.category} onChange={handleField}>
                {PRESET_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                <option value="__custom__">+ Custom Category...</option>
              </select>
            </div>

            {form.category === '__custom__' ? (
              <div className="form-field">
                <label htmlFor="online-proj-custom-cat">Custom category name *</label>
                <input id="online-proj-custom-cat" name="customCategory" value={form.customCategory} onChange={handleField} required />
              </div>
            ) : (
              <div className="form-field">
                <label htmlFor="online-proj-date">Completion date</label>
                <input id="online-proj-date" name="completion_date" type="date" value={form.completion_date} onChange={handleField} />
              </div>
            )}

            {form.category === '__custom__' && (
              <div className="form-field">
                <label htmlFor="online-proj-date-2">Completion date</label>
                <input id="online-proj-date-2" name="completion_date" type="date" value={form.completion_date} onChange={handleField} />
              </div>
            )}

            <div className="form-field span-2">
              <label htmlFor="online-proj-summary">Short summary *</label>
              <textarea id="online-proj-summary" name="summary" rows={2} style={{ minHeight: '76px' }} value={form.summary} onChange={handleField} />
            </div>

            <div className="form-field span-2">
              <label htmlFor="online-proj-description">Full description</label>
              <textarea id="online-proj-description" name="description" rows={5} value={form.description} onChange={handleField} />
            </div>

            <div className="form-field span-2">
              <label htmlFor="online-proj-tech">Technologies used</label>
              <div className="chip-input-row">
                <input
                  id="online-proj-tech"
                  type="text"
                  placeholder="Type e.g. React.js, Supabase and click Add"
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
                        onClick={() => setForm((prev) => ({
                          ...prev,
                          technologies: prev.technologies.filter((t) => t !== tech)
                        }))}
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
              <label htmlFor="online-proj-highlight">Key highlights (optional)</label>
              <div className="chip-input-row">
                <input
                  id="online-proj-highlight"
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
                        aria-label="Remove highlight"
                        onClick={() => setForm((prev) => ({
                          ...prev,
                          highlights: prev.highlights.filter((_, idx) => idx !== i)
                        }))}
                      >
                        <Trash2 size={13} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="online-proj-thumbnail">Project thumbnail (JPG, PNG, WebP)</label>
              <div className="upload-drop-box">
                {activeThumbPreview ? (
                  <div className="upload-preview-single">
                    <img src={activeThumbPreview} alt="Project thumbnail preview" />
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
                    <small>Public-read bucket, admin-only write (max 8 MB)</small>
                  </button>
                )}
                <input
                  id="online-proj-thumbnail"
                  ref={thumbInputRef}
                  type="file"
                  accept={PROJECT_MIME_TYPES.join(',')}
                  hidden
                  onChange={handleThumbPick}
                />
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="online-proj-screenshots">Additional screenshots (optional)</label>
              <div className="upload-drop-box">
                <button
                  type="button"
                  className="upload-trigger-btn"
                  style={{ padding: '1rem' }}
                  onClick={() => shotsInputRef.current?.click()}
                >
                  <Upload size={18} />
                  <span>Add Screenshots</span>
                  <small>Multi-select up to 12 images (max 8 MB each)</small>
                </button>
                <input
                  id="online-proj-screenshots"
                  ref={shotsInputRef}
                  type="file"
                  accept={PROJECT_MIME_TYPES.join(',')}
                  multiple
                  hidden
                  onChange={handleShotsPick}
                />
                {(existingShotPaths.length > 0 || existingShotUrls.length > 0 || queuedShots.length > 0) && (
                  <div className="upload-multi-grid">
                    {existingShotPaths.map((p) => (
                      <div className="upload-multi-tile" key={p}>
                        <img src={getPublicProjectImageUrl(p)} alt="Stored screenshot" />
                        <button
                          type="button"
                          className="mini-icon-btn danger queued-remove"
                          onClick={() => removeExistingShotPath(p)}
                          aria-label="Remove screenshot"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    ))}
                    {existingShotUrls.map((u) => (
                      <div className="upload-multi-tile" key={u}>
                        <img src={u} alt="Linked screenshot" />
                        <button
                          type="button"
                          className="mini-icon-btn danger queued-remove"
                          onClick={() => removeExistingShotUrl(u)}
                          aria-label="Remove linked screenshot"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    ))}
                    {queuedShots.map((q) => (
                      <div className="upload-multi-tile queued" key={q.id}>
                        <img src={q.preview} alt="Queued screenshot" />
                        <span className="queued-tag">NEW</span>
                        <button
                          type="button"
                          className="mini-icon-btn danger queued-remove"
                          onClick={() => removeQueuedShot(q.id)}
                          aria-label="Remove queued screenshot"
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
              <label htmlFor="online-proj-github">GitHub URL (optional)</label>
              <input id="online-proj-github" name="github_url" type="url" placeholder="https://github.com/..." value={form.github_url} onChange={handleField} />
            </div>

            <div className="form-field">
              <label htmlFor="online-proj-live">Live Demo URL (optional)</label>
              <input id="online-proj-live" name="live_url" type="url" placeholder="https://..." value={form.live_url} onChange={handleField} />
            </div>

            <div className="form-field">
              <label htmlFor="online-proj-status">Status</label>
              <select id="online-proj-status" name="status" value={form.status} onChange={handleField}>
                <option value="Completed">Completed</option>
                <option value="In Progress">In Progress</option>
                <option value="Archived">Archived</option>
              </select>
            </div>

            <div className="form-field" style={{ justifyContent: 'flex-end', gap: '0.6rem' }}>
              <label className="featured-toggle-box">
                <input type="checkbox" name="featured" checked={form.featured} onChange={handleField} />
                <Star size={16} fill={form.featured ? '#d92323' : 'none'} color="#d92323" />
                <span><strong>Featured</strong></span>
              </label>
            </div>

            <div className="form-field span-2">
              <label className="featured-toggle-box">
                <input type="checkbox" name="published" checked={form.published} onChange={handleField} />
                <span>
                  <strong>Published</strong>
                  <small style={{ display: 'block', color: 'var(--ink-muted)', fontWeight: 400 }}>
                    Published projects are visible immediately on the public portfolio.
                  </small>
                </span>
              </label>
            </div>
          </div>

          <div className="form-submit-row">
            <span className="form-note">Uploads go to the public-read Supabase bucket with admin-only write RLS.</span>
            <button type="submit" className="btn-editorial btn-primary" disabled={saving}>
              {saving ? <Loader2 size={15} className="spin-icon" /> : <Save size={15} />}
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Publish project'}
            </button>
          </div>
        </form>
      )}

      <section className="admin-panel online-certificate-list">
        <div className="admin-panel-head">
          <h2 className="admin-panel-title">PROJECTS ({projects.length})</h2>
          <div className="works-filter-bar" role="group" aria-label="Filter projects by category">
            {categories.map((category) => (
              <button
                type="button"
                key={category}
                className={`filter-pill ${activeCategory === category ? 'active' : ''}`}
                aria-pressed={activeCategory === category}
                onClick={() => setActiveCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <p style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--ink-muted)' }}>
            <Loader2 size={16} className="spin-icon" /> Loading projects...
          </p>
        ) : visibleProjects.length > 0 ? (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Thumbnail</th>
                  <th>Project</th>
                  <th>Category &amp; Date</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleProjects.map((project) => (
                  <tr key={project.id}>
                    <td style={{ width: '98px' }}>
                      {project.thumbnail ? (
                        <img
                          src={project.thumbnail}
                          alt={project.title}
                          style={{ width: '82px', height: '50px', objectFit: 'cover', border: '1px solid var(--ink)' }}
                        />
                      ) : (
                        <div className="admin-thumb-empty">No Img</div>
                      )}
                    </td>
                    <td>
                      <strong>{project.title}</strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                        {(project.technologies || []).slice(0, 4).join(' · ')}
                      </div>
                    </td>
                    <td>
                      <span className="tech-tag">{project.category}</span>
                      {project.completionDate && (
                        <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginTop: '0.2rem' }}>
                          <Calendar size={11} style={{ verticalAlign: '-1px', marginRight: '3px' }} />
                          {formatDisplayDate(project.completionDate)}
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                        <span className="tech-tag">{project.published ? 'Published' : 'Draft'}</span>
                        {project.featured && (
                          <span className="tech-tag" style={{ background: 'var(--red)', color: '#fff', borderColor: 'var(--red)' }}>
                            <Star size={10} fill="currentColor" /> Featured
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="table-actions">
                        <Link to={`/projects/${project.slug}`} className="copy-mini-btn">
                          <ExternalLink size={12} /> View
                        </Link>
                        <button type="button" className="copy-mini-btn" onClick={() => startEdit(project)}>
                          <Edit3 size={12} /> Edit
                        </button>
                        <button type="button" className="copy-mini-btn danger" onClick={() => setDeleteTarget(project)}>
                          <Trash2 size={12} /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="works-state-box">
            <FolderOpen size={24} />
            <div>
              <strong>No projects in Supabase yet</strong>
              <p>Click &ldquo;Add project&rdquo; or &ldquo;Import Starter Projects&rdquo; to copy your existing projects without overwriting anything.</p>
            </div>
          </div>
        )}
      </section>

      {deleteTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirm project deletion" onClick={() => setDeleteTarget(null)}>
          <div className="modal-sheet" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span>CONFIRM DELETE</span>
              <button type="button" className="modal-close-btn" aria-label="Close delete confirmation" onClick={() => setDeleteTarget(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <p>Delete <strong>{deleteTarget.title}</strong> and remove its uploaded Supabase images?</p>
              <div className="certificate-form-actions">
                <button type="button" className="btn-editorial btn-secondary" onClick={() => setDeleteTarget(null)}>Cancel</button>
                <button type="button" className="btn-editorial btn-primary" style={{ background: 'var(--red)' }} onClick={confirmDelete}>
                  <Trash2 size={14} /> Delete project
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default OnlineProjectsManager;
