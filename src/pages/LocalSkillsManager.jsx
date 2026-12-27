import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Edit3,
  Loader2,
  Plus,
  Save,
  Trash2,
  X
} from 'lucide-react';

const PROFICIENCY_OPTIONS = [
  { value: '', label: 'None (hidden on portfolio)' },
  { value: 'Beginner', label: 'Beginner' },
  { value: 'Intermediate', label: 'Intermediate' },
  { value: 'Advanced', label: 'Advanced' },
  { value: 'Expert', label: 'Expert' }
];

const ICON_OPTIONS = [
  'Code2',
  'Palette',
  'Braces',
  'Atom',
  'Server',
  'Route',
  'Database',
  'PenTool',
  'Smartphone',
  'Cpu',
  'FileText',
  'Table',
  'Layers',
  'GitBranch',
  'Terminal',
  'Cloud',
  'Shield',
  'Sparkles',
  'Wrench',
  'Globe'
];

const EMPTY_FORM = {
  name: '',
  category: '',
  customCategory: '',
  categorySubtitle: '',
  proficiency: '',
  code: '',
  icon: 'Code2',
  note: ''
};

export function LocalSkillsManager({ onCountChange }) {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('all');
  const [mode, setMode] = useState('list'); // 'list' | 'form'
  const [editing, setEditing] = useState(null); // { skill, categoryTitle }
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null); // { skill, categoryTitle }

  const totalSkills = groups.reduce((acc, g) => acc + (g.skills?.length || 0), 0);

  const loadSkills = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/__local_manager/skills');
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || 'Could not load skills.json');
      const next = Array.isArray(json.data) ? json.data : [];
      setGroups(next);
      if (onCountChange) {
        onCountChange(next.reduce((acc, g) => acc + (g.skills?.length || 0), 0));
      }
    } catch (err) {
      setError(err.message || 'Local skills manager is only available while running `vite dev`.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSkills();
  }, []);

  const syncGroups = (nextGroups) => {
    setGroups(nextGroups);
    if (onCountChange) {
      onCountChange(nextGroups.reduce((acc, g) => acc + (g.skills?.length || 0), 0));
    }
  };

  const openAddForm = (defaultCategory) => {
    const fallbackCat = defaultCategory || groups[0]?.title || '__custom__';
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      category: fallbackCat
    });
    setError('');
    setNotice('');
    setMode('form');
  };

  const openEditForm = (skill, categoryTitle) => {
    setEditing({ skill, categoryTitle });
    setForm({
      name: skill.name || '',
      category: categoryTitle,
      customCategory: '',
      categorySubtitle: '',
      proficiency: skill.proficiency || '',
      code: skill.code || '',
      icon: skill.icon || 'Code2',
      note: skill.note || ''
    });
    setError('');
    setNotice('');
    setMode('form');
  };

  const handleField = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');

    const name = form.name.trim();
    const category =
      form.category === '__custom__' ? form.customCategory.trim() : form.category.trim();

    if (!name) {
      setError('Please enter a Skill Name.');
      return;
    }
    if (!category) {
      setError('Please choose or enter a Category.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name,
        category,
        categorySubtitle: form.category === '__custom__' ? form.categorySubtitle.trim() : undefined,
        proficiency: form.proficiency,
        code: form.code.trim().toUpperCase(),
        icon: form.icon,
        note: form.note.trim()
      };

      const url = editing
        ? `/__local_manager/skills/${encodeURIComponent(editing.skill.id)}`
        : '/__local_manager/skills';

      const res = await fetch(url, {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || 'Failed to save skill.');

      syncGroups(json.data.groups);
      setNotice(
        editing
          ? `Updated "${json.data.skill.name}" in src/data/skills.json.`
          : `Added "${json.data.skill.name}" to "${json.data.category}" in src/data/skills.json.`
      );
      setEditing(null);
      setMode('list');
    } catch (err) {
      setError(err.message || 'Could not save skills.json.');
    } finally {
      setSaving(false);
    }
  };

  const persistOrder = async (nextGroups, message) => {
    setError('');
    setNotice('');
    try {
      const res = await fetch('/__local_manager/skills/reorder', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groups: nextGroups })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || 'Could not reorder skills.');
      syncGroups(json.data);
      setNotice(message);
    } catch (err) {
      setError(err.message || 'Reorder failed.');
    }
  };

  const moveSkill = async (groupId, skillIdx, direction) => {
    const gIdx = groups.findIndex((g) => g.id === groupId);
    if (gIdx === -1) return;
    const targetIdx = skillIdx + direction;
    const currentSkills = groups[gIdx].skills || [];
    if (targetIdx < 0 || targetIdx >= currentSkills.length) return;

    const nextGroups = groups.map((g, idx) => {
      if (idx !== gIdx) return g;
      const copy = [...g.skills];
      const [moved] = copy.splice(skillIdx, 1);
      copy.splice(targetIdx, 0, moved);
      return { ...g, skills: copy };
    });

    await persistOrder(
      nextGroups,
      `Reordered "${currentSkills[skillIdx].name}" in ${groups[gIdx].title} and saved src/data/skills.json.`
    );
  };

  const moveCategory = async (groupIdx, direction) => {
    const targetIdx = groupIdx + direction;
    if (targetIdx < 0 || targetIdx >= groups.length) return;

    const nextGroups = [...groups];
    const [moved] = nextGroups.splice(groupIdx, 1);
    nextGroups.splice(targetIdx, 0, moved);

    await persistOrder(
      nextGroups,
      `Reordered category "${moved.title}" and saved src/data/skills.json.`
    );
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setError('');
    setNotice('');
    try {
      const res = await fetch(
        `/__local_manager/skills/${encodeURIComponent(deleteTarget.skill.id)}`,
        { method: 'DELETE' }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json?.message || 'Delete failed.');
      syncGroups(json.data);
      setNotice(`Deleted "${deleteTarget.skill.name}" from src/data/skills.json.`);
      setDeleteTarget(null);
    } catch (err) {
      setError(err.message || 'Could not delete skill.');
      setDeleteTarget(null);
    }
  };

  const visibleGroups = groups.filter(
    (g) => activeCategory === 'all' || g.id === activeCategory
  );

  return (
    <section aria-label="Manage Skills">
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

      {mode === 'list' && (
        <div className="admin-panel">
          <div className="admin-panel-head">
            <div>
              <span className="kicker">
                <span className="kicker-dot" />
                Centralized JSON &bull; src/data/skills.json
              </span>
              <h2 className="admin-panel-title" style={{ fontSize: '1.5rem' }}>
                ALL SKILLS ({totalSkills})
              </h2>
            </div>
            <button type="button" className="btn-editorial btn-primary" onClick={() => openAddForm()}>
              <Plus size={15} />
              Add Skill
            </button>
          </div>

          <div className="works-filter-bar" role="group" aria-label="Filter skills by category" style={{ marginBottom: '1.25rem' }}>
            <button
              type="button"
              className={`filter-pill ${activeCategory === 'all' ? 'active' : ''}`}
              aria-pressed={activeCategory === 'all'}
              onClick={() => setActiveCategory('all')}
            >
              All ({totalSkills})
            </button>
            {groups.map((group) => (
              <button
                type="button"
                key={group.id}
                className={`filter-pill ${activeCategory === group.id ? 'active' : ''}`}
                aria-pressed={activeCategory === group.id}
                onClick={() => setActiveCategory(group.id)}
              >
                {group.title} ({group.skills?.length || 0})
              </button>
            ))}
          </div>

          {loading ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: 'var(--ink-muted)' }}>
              <Loader2 size={18} className="spin-icon" />
              Loading skills.json...
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {visibleGroups.map((group) => {
                const fullIdx = groups.findIndex((g) => g.id === group.id);
                return (
                  <div
                    key={group.id}
                    style={{
                      border: '1.5px solid var(--ink)',
                      background: 'var(--paper-pure)'
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.75rem',
                        flexWrap: 'wrap',
                        padding: '0.75rem 1rem',
                        background: 'var(--ink)',
                        color: '#fff'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.6rem' }}>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--red-bright)', fontWeight: 700 }}>
                          {group.index}
                        </span>
                        <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', letterSpacing: '0.03em', textTransform: 'uppercase' }}>
                          {group.title}
                        </strong>
                        {group.subtitle && (
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.65rem', color: 'rgba(255,255,255,0.7)', textTransform: 'uppercase' }}>
                            {group.subtitle}
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="copy-mini-btn"
                          style={{ color: '#0f0f0f' }}
                          disabled={fullIdx <= 0}
                          onClick={() => moveCategory(fullIdx, -1)}
                          aria-label={`Move ${group.title} category up`}
                          title="Move category up"
                        >
                          <ArrowUp size={12} />
                        </button>
                        <button
                          type="button"
                          className="copy-mini-btn"
                          style={{ color: '#0f0f0f' }}
                          disabled={fullIdx === groups.length - 1}
                          onClick={() => moveCategory(fullIdx, 1)}
                          aria-label={`Move ${group.title} category down`}
                          title="Move category down"
                        >
                          <ArrowDown size={12} />
                        </button>
                        <button
                          type="button"
                          className="copy-mini-btn"
                          style={{ color: '#0f0f0f' }}
                          onClick={() => openAddForm(group.title)}
                        >
                          <Plus size={12} /> Add to {group.title}
                        </button>
                      </div>
                    </div>

                    {(!group.skills || group.skills.length === 0) ? (
                      <div style={{ padding: '1rem', fontSize: '0.85rem', color: 'var(--ink-muted)' }}>
                        No skills in this category yet. (Empty categories are automatically hidden on the public portfolio.)
                      </div>
                    ) : (
                      <div className="admin-table-wrap">
                        <table className="admin-table">
                          <thead>
                            <tr>
                              <th style={{ width: '68px' }}>Code</th>
                              <th>Skill</th>
                              <th>Proficiency</th>
                              <th>Order</th>
                              <th style={{ textAlign: 'right' }}>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {group.skills.map((skill, sIdx) => (
                              <tr key={skill.id}>
                                <td>
                                  <span className="tech-tag">{skill.code || 'SKL'}</span>
                                </td>
                                <td>
                                  <strong>{skill.name}</strong>
                                  {skill.note && (
                                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                                      {skill.note}
                                    </div>
                                  )}
                                </td>
                                <td>
                                  {skill.proficiency ? (
                                    <span className="tech-tag tech-tag-dark">{skill.proficiency}</span>
                                  ) : (
                                    <span style={{ color: 'var(--ink-muted)', fontSize: '0.8rem' }}>—</span>
                                  )}
                                </td>
                                <td>
                                  <div style={{ display: 'inline-flex', gap: '0.3rem' }}>
                                    <button
                                      type="button"
                                      className="copy-mini-btn"
                                      disabled={sIdx === 0}
                                      onClick={() => moveSkill(group.id, sIdx, -1)}
                                      aria-label={`Move ${skill.name} up`}
                                      title="Move up"
                                    >
                                      <ArrowUp size={12} />
                                    </button>
                                    <button
                                      type="button"
                                      className="copy-mini-btn"
                                      disabled={sIdx === group.skills.length - 1}
                                      onClick={() => moveSkill(group.id, sIdx, 1)}
                                      aria-label={`Move ${skill.name} down`}
                                      title="Move down"
                                    >
                                      <ArrowDown size={12} />
                                    </button>
                                  </div>
                                </td>
                                <td>
                                  <div className="table-actions">
                                    <button
                                      type="button"
                                      className="copy-mini-btn"
                                      onClick={() => openEditForm(skill, group.title)}
                                    >
                                      <Edit3 size={12} /> Edit
                                    </button>
                                    <button
                                      type="button"
                                      className="copy-mini-btn danger"
                                      onClick={() => setDeleteTarget({ skill, categoryTitle: group.title })}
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
                );
              })}
            </div>
          )}
        </div>
      )}

      {mode === 'form' && (
        <form className="admin-panel" onSubmit={handleSave} noValidate>
          <div className="admin-panel-head">
            <div>
              <span className="kicker">
                <span className="kicker-dot" />
                {editing ? `Editing: ${editing.skill.name}` : 'New Skill Entry'}
              </span>
              <h2 className="admin-panel-title">
                {editing ? 'EDIT SKILL' : 'ADD NEW SKILL'}
              </h2>
            </div>
            <button
              type="button"
              className="btn-editorial btn-secondary"
              onClick={() => {
                setMode('list');
                setEditing(null);
                setError('');
              }}
            >
              Cancel
            </button>
          </div>

          <div className="admin-form-grid">
            <div className="form-field">
              <label htmlFor="s-name">Skill Name *</label>
              <input
                id="s-name"
                name="name"
                type="text"
                placeholder="e.g. TypeScript"
                value={form.name}
                onChange={handleField}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="s-cat">Category *</label>
              <select id="s-cat" name="category" value={form.category} onChange={handleField}>
                {groups.map((g) => (
                  <option key={g.id} value={g.title}>{g.title}</option>
                ))}
                <option value="__custom__">+ New Category...</option>
              </select>
            </div>

            {form.category === '__custom__' && (
              <>
                <div className="form-field">
                  <label htmlFor="s-cat-custom">New Category Name *</label>
                  <input
                    id="s-cat-custom"
                    name="customCategory"
                    type="text"
                    placeholder="e.g. DevOps & Cloud"
                    value={form.customCategory}
                    onChange={handleField}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="s-cat-sub">Category Subtitle (Optional)</label>
                  <input
                    id="s-cat-sub"
                    name="categorySubtitle"
                    type="text"
                    placeholder="e.g. Deployment & automation"
                    value={form.categorySubtitle}
                    onChange={handleField}
                  />
                </div>
              </>
            )}

            <div className="form-field">
              <label htmlFor="s-proficiency">Proficiency Level (Optional)</label>
              <select
                id="s-proficiency"
                name="proficiency"
                value={form.proficiency}
                onChange={handleField}
              >
                {PROFICIENCY_OPTIONS.map((opt) => (
                  <option key={opt.value || 'none'} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="s-code">Short Badge Code (Optional)</label>
              <input
                id="s-code"
                name="code"
                type="text"
                maxLength={5}
                placeholder="Auto-generated if empty (e.g. TS)"
                value={form.code}
                onChange={handleField}
              />
            </div>

            <div className="form-field">
              <label htmlFor="s-icon">Icon</label>
              <select id="s-icon" name="icon" value={form.icon} onChange={handleField}>
                {ICON_OPTIONS.map((iconName) => (
                  <option key={iconName} value={iconName}>{iconName}</option>
                ))}
              </select>
            </div>

            <div className="form-field span-2">
              <label htmlFor="s-note">Short Description / Note (Optional)</label>
              <input
                id="s-note"
                name="note"
                type="text"
                placeholder="e.g. Static typing for scalable apps"
                value={form.note}
                onChange={handleField}
              />
            </div>
          </div>

          <div className="form-submit-row">
            <span className="form-note">
              Writes directly to <code>src/data/skills.json</code> (Vite HMR updates the portfolio automatically).
            </span>
            <button type="submit" className="btn-editorial btn-primary" disabled={saving}>
              {saving ? <Loader2 size={15} className="spin-icon" /> : <Save size={15} />}
              {saving ? 'Saving...' : editing ? 'Save Skill Changes' : 'Add Skill to Portfolio'}
            </button>
          </div>
        </form>
      )}

      {deleteTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => setDeleteTarget(null)}>
          <div className="modal-sheet" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', letterSpacing: '0.12em' }}>
                CONFIRM DELETE
              </span>
              <button type="button" className="modal-close-btn" onClick={() => setDeleteTarget(null)} aria-label="Close modal">
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <p style={{ marginTop: 0 }}>
                Delete <strong>&ldquo;{deleteTarget.skill.name}&rdquo;</strong> from <strong>{deleteTarget.categoryTitle}</strong> in <code>skills.json</code>?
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
                  <Trash2 size={15} /> Delete Skill
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default LocalSkillsManager;
