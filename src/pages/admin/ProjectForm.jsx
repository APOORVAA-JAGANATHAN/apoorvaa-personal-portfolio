import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Plus,
  Save,
  Star,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { apiRequest, resolveMediaUrl, validateImageFile } from '../../lib/api';

function buildInitial(project) {
  if (!project) {
    return {
      title: '',
      category_id: '',
      summary: '',
      description: '',
      tech_stack: [],
      features: [],
      live_url: '',
      github_url: '',
      completion_date: '',
      project_status: 'Completed',
      is_featured: false,
      display_order: 0
    };
  }
  return {
    title: project.title || '',
    category_id: project.category_id ? String(project.category_id) : '',
    summary: project.summary || '',
    description: project.description || '',
    tech_stack: Array.isArray(project.tech_stack) ? project.tech_stack : [],
    features: Array.isArray(project.features) ? project.features : [],
    live_url: project.live_url || '',
    github_url: project.github_url || '',
    completion_date: project.completion_date ? String(project.completion_date).slice(0, 10) : '',
    project_status: project.project_status === 'In Progress' ? 'In Progress' : 'Completed',
    is_featured: Boolean(project.is_featured),
    display_order: project.display_order || 0
  };
}

export function ProjectForm({ project, categories, onSaved, onCancel }) {
  const isEditing = Boolean(project?.id);
  const [form, setForm] = useState(() => buildInitial(project));
  const [techInput, setTechInput] = useState('');
  const [featureInput, setFeatureInput] = useState('');

  // Thumbnail state
  const [existingThumb, setExistingThumb] = useState(project?.thumbnail_url || '');
  const [thumbFile, setThumbFile] = useState(null);
  const [thumbPreview, setThumbPreview] = useState('');
  const [removeExistingThumb, setRemoveExistingThumb] = useState(false);

  // Screenshots state
  const [existingImages, setExistingImages] = useState(project?.images || []);
  const [queuedScreenshots, setQueuedScreenshots] = useState([]); // { id, file, preview }

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const thumbRef = useRef(null);
  const screensRef = useRef(null);

  useEffect(() => {
    setForm(buildInitial(project));
    setExistingThumb(project?.thumbnail_url || '');
    setExistingImages(project?.images || []);
    setThumbFile(null);
    setThumbPreview('');
    setRemoveExistingThumb(false);
    setQueuedScreenshots([]);
    setError('');
    setSuccess('');
  }, [project]);

  useEffect(() => {
    return () => {
      if (thumbPreview) URL.revokeObjectURL(thumbPreview);
      queuedScreenshots.forEach((s) => URL.revokeObjectURL(s.preview));
    };
  }, [thumbPreview, queuedScreenshots]);

  const handleField = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const addTech = () => {
    const items = techInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    if (!items.length) return;
    setForm((prev) => ({
      ...prev,
      tech_stack: Array.from(new Set([...prev.tech_stack, ...items]))
    }));
    setTechInput('');
  };

  const removeTech = (tech) => {
    setForm((prev) => ({
      ...prev,
      tech_stack: prev.tech_stack.filter((t) => t !== tech)
    }));
  };

  const addFeature = () => {
    const trimmed = featureInput.trim();
    if (!trimmed) return;
    setForm((prev) => ({
      ...prev,
      features: [...prev.features, trimmed]
    }));
    setFeatureInput('');
  };

  const removeFeature = (idx) => {
    setForm((prev) => ({
      ...prev,
      features: prev.features.filter((_, i) => i !== idx)
    }));
  };

  const handleThumbSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const errMsg = validateImageFile(file);
    if (errMsg) {
      setError(errMsg);
      e.target.value = '';
      return;
    }
    setError('');
    if (thumbPreview) URL.revokeObjectURL(thumbPreview);
    setThumbFile(file);
    setThumbPreview(URL.createObjectURL(file));
    setRemoveExistingThumb(false);
    e.target.value = '';
  };

  const clearThumbnail = () => {
    if (thumbPreview) URL.revokeObjectURL(thumbPreview);
    setThumbFile(null);
    setThumbPreview('');
    if (existingThumb) {
      setRemoveExistingThumb(true);
      setExistingThumb('');
    }
  };

  const handleScreenshotsSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const next = [];
    for (const file of files) {
      const errMsg = validateImageFile(file);
      if (errMsg) {
        setError(errMsg);
        e.target.value = '';
        return;
      }
      next.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        preview: URL.createObjectURL(file)
      });
    }
    setError('');
    setQueuedScreenshots((prev) => [...prev, ...next].slice(0, 10));
    e.target.value = '';
  };

  const removeQueuedScreenshot = (id) => {
    setQueuedScreenshots((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((i) => i.id !== id);
    });
  };

  const deleteExistingScreenshot = async (imgId) => {
    setError('');
    try {
      await apiRequest(`/api/admin/projects/images/${imgId}`, { method: 'DELETE' });
      setExistingImages((prev) => prev.filter((i) => i.id !== imgId));
    } catch (err) {
      setError(err.message || 'Could not delete screenshot.');
    }
  };

  const promoteExistingScreenshot = async (imgId) => {
    if (!project?.id) return;
    setError('');
    try {
      const res = await apiRequest(`/api/admin/projects/${project.id}/images/${imgId}/primary`, {
        method: 'PATCH'
      });
      setExistingImages(res?.data?.images || []);
    } catch (err) {
      setError(err.message || 'Could not set primary image.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (form.title.trim().length < 2) {
      setError('Project Title is required (at least 2 characters).');
      return;
    }
    if (form.summary.trim().length < 10) {
      setError('Short Description must be at least 10 characters.');
      return;
    }
    if (form.description.trim().length < 10) {
      setError('Full Project Description must be at least 10 characters.');
      return;
    }
    if (!form.tech_stack.length) {
      setError('Please add at least one technology to the Technology Stack.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        category_id: form.category_id ? Number(form.category_id) : null,
        summary: form.summary.trim(),
        description: form.description.trim(),
        tech_stack: form.tech_stack,
        features: form.features,
        live_url: form.live_url.trim() || null,
        github_url: form.github_url.trim() || null,
        completion_date: form.completion_date || null,
        project_status: form.project_status,
        status_label: form.project_status,
        is_featured: form.is_featured,
        display_order: Number(form.display_order) || 0
      };

      const savedRes = isEditing
        ? await apiRequest(`/api/admin/projects/${project.id}`, { method: 'PUT', body: payload })
        : await apiRequest('/api/admin/projects', { method: 'POST', body: payload });

      const savedProject = savedRes.data;
      const projectId = savedProject.id;

      // Remove existing thumbnail if cleared
      if (isEditing && removeExistingThumb && !thumbFile) {
        await apiRequest(`/api/admin/projects/${projectId}/thumbnail`, { method: 'DELETE' });
      }

      // Upload new thumbnail if chosen
      if (thumbFile) {
        const fd = new FormData();
        fd.append('thumbnail', thumbFile);
        await apiRequest(`/api/admin/projects/${projectId}/thumbnail`, {
          method: 'POST',
          body: fd,
          isFormData: true
        });
      }

      // Upload multiple screenshots if queued
      if (queuedScreenshots.length > 0) {
        const fd = new FormData();
        queuedScreenshots.forEach((s) => fd.append('images', s.file));
        await apiRequest(`/api/admin/projects/${projectId}/images`, {
          method: 'POST',
          body: fd,
          isFormData: true
        });
      }

      setSuccess(
        isEditing
          ? 'Project updated and published to the live portfolio!'
          : 'New project created and published to the live portfolio!'
      );
      if (onSaved) await onSaved(projectId);
    } catch (err) {
      setError(err.message || 'Failed to save project.');
    } finally {
      setSaving(false);
    }
  };

  const activeThumbDisplay = thumbPreview || (existingThumb ? resolveMediaUrl(existingThumb) : '');

  return (
    <form className="admin-panel" onSubmit={handleSubmit} noValidate>
      <div className="admin-panel-head">
        <div>
          <span className="kicker">
            <span className="kicker-dot" />
            {isEditing ? `Editing Project #${project.id}` : 'New Database Entry'}
          </span>
          <h2 className="admin-panel-title">
            {isEditing ? 'EDIT PROJECT' : 'ADD NEW PROJECT'}
          </h2>
        </div>
        {onCancel && (
          <button type="button" className="btn-editorial btn-secondary" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>

      <div className="admin-form-grid">
        {/* 1. Project Title */}
        <div className="form-field span-2">
          <label htmlFor="proj-title">1. Project Title *</label>
          <input
            id="proj-title"
            name="title"
            type="text"
            placeholder="e.g. AI Powered Smart Agriculture Dashboard"
            value={form.title}
            onChange={handleField}
            required
          />
        </div>

        {/* 2. Project Category */}
        <div className="form-field">
          <label htmlFor="proj-cat">2. Project Category</label>
          <select
            id="proj-cat"
            name="category_id"
            value={form.category_id}
            onChange={handleField}
          >
            <option value="">— Select Category —</option>
            {categories.map((cat) => (
              <option key={cat.id} value={String(cat.id)}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        {/* 11. Project Status */}
        <div className="form-field">
          <label htmlFor="proj-status">Project Status</label>
          <select
            id="proj-status"
            name="project_status"
            value={form.project_status}
            onChange={handleField}
          >
            <option value="Completed">Completed</option>
            <option value="In Progress">In Progress</option>
          </select>
        </div>

        {/* 3. Short Description */}
        <div className="form-field span-2">
          <label htmlFor="proj-summary">3. Short Description (Card Preview) *</label>
          <textarea
            id="proj-summary"
            name="summary"
            rows={2}
            style={{ minHeight: '78px' }}
            placeholder="Concise 1–2 sentence overview displayed on portfolio cards..."
            value={form.summary}
            onChange={handleField}
            required
          />
        </div>

        {/* 4. Full Project Description */}
        <div className="form-field span-2">
          <label htmlFor="proj-desc">4. Full Project Description (Details Page) *</label>
          <textarea
            id="proj-desc"
            name="description"
            rows={5}
            placeholder="Detailed project architecture, goals, problem solved, and technical implementation..."
            value={form.description}
            onChange={handleField}
            required
          />
        </div>

        {/* 5. Technology Stack */}
        <div className="form-field span-2">
          <label htmlFor="proj-tech">5. Technology Stack *</label>
          <div className="chip-input-row">
            <input
              id="proj-tech"
              type="text"
              placeholder="Type tech (e.g. React.js, Node.js) and click Add"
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
              <Plus size={15} />
              Add
            </button>
          </div>
          {form.tech_stack.length > 0 && (
            <div className="chip-list">
              {form.tech_stack.map((tech) => (
                <span className="chip-removable" key={tech}>
                  {tech}
                  <button
                    type="button"
                    onClick={() => removeTech(tech)}
                    aria-label={`Remove ${tech}`}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Optional Key Highlights */}
        <div className="form-field span-2">
          <label htmlFor="proj-feature">Key Highlights (Optional)</label>
          <div className="chip-input-row">
            <input
              id="proj-feature"
              type="text"
              placeholder="Add a highlight bullet shown on the project details page"
              value={featureInput}
              onChange={(e) => setFeatureInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addFeature();
                }
              }}
            />
            <button type="button" className="btn-editorial btn-secondary" onClick={addFeature}>
              <Plus size={15} />
              Add
            </button>
          </div>
          {form.features.length > 0 && (
            <ul className="admin-feature-list">
              {form.features.map((feat, i) => (
                <li key={i}>
                  <span>{feat}</span>
                  <button type="button" onClick={() => removeFeature(i)} aria-label="Remove highlight">
                    <Trash2 size={13} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 6. Project Thumbnail Upload */}
        <div className="form-field">
          <label>6. Project Thumbnail (JPG, PNG, WebP · Max 5 MB)</label>
          <div className="upload-drop-box">
            {activeThumbDisplay ? (
              <div className="upload-preview-single">
                <img src={activeThumbDisplay} alt="Thumbnail preview" />
                <div className="upload-preview-actions">
                  <button
                    type="button"
                    className="copy-mini-btn"
                    onClick={() => thumbRef.current?.click()}
                  >
                    <Upload size={12} />
                    Replace
                  </button>
                  <button
                    type="button"
                    className="copy-mini-btn danger"
                    onClick={clearThumbnail}
                  >
                    <Trash2 size={12} />
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="upload-trigger-btn"
                onClick={() => thumbRef.current?.click()}
              >
                <ImagePlus size={22} />
                <span>Select Thumbnail Image</span>
                <small>JPG, PNG, or WebP up to 5 MB</small>
              </button>
            )}
            <input
              ref={thumbRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={handleThumbSelect}
            />
          </div>
        </div>

        {/* 7. Multiple Screenshots Upload */}
        <div className="form-field">
          <label>7. Multiple Screenshots (Up to 10 images)</label>
          <div className="upload-drop-box">
            <button
              type="button"
              className="upload-trigger-btn"
              style={{ padding: '1rem' }}
              onClick={() => screensRef.current?.click()}
            >
              <Upload size={18} />
              <span>Add Project Screenshots</span>
              <small>Multi-select JPG, PNG, or WebP</small>
            </button>
            <input
              ref={screensRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              hidden
              onChange={handleScreenshotsSelect}
            />

            {(existingImages.length > 0 || queuedScreenshots.length > 0) && (
              <div className="upload-multi-grid">
                {existingImages.map((img) => (
                  <div className="upload-multi-tile" key={`ex-${img.id}`}>
                    <img src={resolveMediaUrl(img.image_url)} alt={img.caption || 'Screenshot'} />
                    <div className="upload-multi-bar">
                      <button
                        type="button"
                        className={`mini-icon-btn ${img.is_primary ? 'is-primary' : ''}`}
                        onClick={() => promoteExistingScreenshot(img.id)}
                        title="Set as primary screenshot"
                      >
                        <Star size={11} fill={img.is_primary ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        type="button"
                        className="mini-icon-btn danger"
                        onClick={() => deleteExistingScreenshot(img.id)}
                        title="Delete screenshot"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                ))}

                {queuedScreenshots.map((item) => (
                  <div className="upload-multi-tile queued" key={item.id}>
                    <img src={item.preview} alt="Queued upload" />
                    <span className="queued-tag">NEW</span>
                    <button
                      type="button"
                      className="mini-icon-btn danger queued-remove"
                      onClick={() => removeQueuedScreenshot(item.id)}
                      title="Remove from upload queue"
                    >
                      <X size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 8. Live Demo URL */}
        <div className="form-field">
          <label htmlFor="proj-live">8. Live Demo URL (Optional)</label>
          <input
            id="proj-live"
            name="live_url"
            type="url"
            placeholder="https://..."
            value={form.live_url}
            onChange={handleField}
          />
        </div>

        {/* 9. GitHub URL */}
        <div className="form-field">
          <label htmlFor="proj-github">9. GitHub Repository URL (Optional)</label>
          <input
            id="proj-github"
            name="github_url"
            type="url"
            placeholder="https://github.com/..."
            value={form.github_url}
            onChange={handleField}
          />
        </div>

        {/* 10. Completion Date */}
        <div className="form-field">
          <label htmlFor="proj-date">10. Project Completion Date</label>
          <input
            id="proj-date"
            name="completion_date"
            type="date"
            value={form.completion_date}
            onChange={handleField}
          />
        </div>

        {/* 12. Featured Toggle */}
        <div className="form-field" style={{ justifyContent: 'flex-end' }}>
          <label className="featured-toggle-box">
            <input
              type="checkbox"
              name="is_featured"
              checked={form.is_featured}
              onChange={handleField}
            />
            <Star size={16} fill={form.is_featured ? '#d92323' : 'none'} color="#d92323" />
            <span>
              <strong>Featured Project</strong>
              <small style={{ display: 'block', color: 'var(--ink-muted)', fontWeight: 400 }}>
                Highlight in Featured filter &amp; top strip
              </small>
            </span>
          </label>
        </div>
      </div>

      {error && (
        <div className="form-feedback error" role="alert">
          <div className="form-feedback-head">
            <AlertCircle size={16} />
            <span>Could Not Save Project</span>
          </div>
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="form-feedback success" role="status">
          <div className="form-feedback-head">
            <CheckCircle2 size={16} />
            <span>Saved</span>
          </div>
          <span>{success}</span>
        </div>
      )}

      <div className="form-submit-row">
        <span className="form-note">
          Changes persist to MySQL and update the public portfolio automatically.
        </span>
        <button type="submit" className="btn-editorial btn-primary" disabled={saving}>
          {saving ? <Loader2 size={15} className="spin-icon" /> : <Save size={15} />}
          {saving ? 'Saving & Uploading...' : isEditing ? 'Update Project' : 'Publish Project'}
        </button>
      </div>
    </form>
  );
}
