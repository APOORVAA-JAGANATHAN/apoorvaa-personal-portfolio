import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Edit3, Plus, Save, Trash2, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';

export function CategoriesManager({ categories, onRefresh }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [displayOrder, setDisplayOrder] = useState(0);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  const resetForm = () => {
    setName('');
    setDescription('');
    setDisplayOrder(0);
    setEditingId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (name.trim().length < 2) {
      setError('Category name must be at least 2 characters.');
      return;
    }

    setBusy(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || '',
        display_order: Number(displayOrder) || 0
      };
      if (editingId) {
        await apiRequest(`/api/admin/categories/${editingId}`, { method: 'PUT', body: payload });
        setSuccess('Category updated.');
      } else {
        await apiRequest('/api/admin/categories', { method: 'POST', body: payload });
        setSuccess('Category created.');
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      setError(err.message || 'Could not save category.');
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (cat) => {
    setEditingId(cat.id);
    setName(cat.name);
    setDescription(cat.description || '');
    setDisplayOrder(cat.display_order || 0);
    setError('');
    setSuccess('');
  };

  const handleDelete = async (cat) => {
    if (!window.confirm(`Delete category "${cat.name}"? Linked projects will stay intact (uncategorized).`)) return;
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/api/admin/categories/${cat.id}`, { method: 'DELETE' });
      setSuccess(`Deleted "${cat.name}".`);
      await onRefresh();
    } catch (err) {
      setError(err.message || 'Could not delete category.');
    }
  };

  return (
    <div className="admin-panel">
      <div className="admin-panel-head">
        <div>
          <span className="kicker">
            <span className="kicker-dot" />
            Portfolio Taxonomy
          </span>
          <h2 className="admin-panel-title">MANAGE CATEGORIES</h2>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="admin-inline-form">
        <div className="form-field">
          <label htmlFor="cat-name">Category Name *</label>
          <input
            id="cat-name"
            type="text"
            placeholder="e.g. Full-Stack & Analytics"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="cat-desc">Description</label>
          <input
            id="cat-desc"
            type="text"
            placeholder="Optional short note"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className="form-field" style={{ maxWidth: '110px' }}>
          <label htmlFor="cat-order">Order</label>
          <input
            id="cat-order"
            type="number"
            min="0"
            value={displayOrder}
            onChange={(e) => setDisplayOrder(e.target.value)}
          />
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end' }}>
          <button type="submit" className="btn-editorial btn-primary" disabled={busy}>
            {editingId ? <Save size={14} /> : <Plus size={14} />}
            {editingId ? 'Update' : 'Add'}
          </button>
          {editingId && (
            <button type="button" className="btn-editorial btn-secondary" onClick={resetForm}>
              <X size={14} />
            </button>
          )}
        </div>
      </form>

      {error && (
        <div className="form-feedback error" role="alert">
          <div className="form-feedback-head"><AlertCircle size={15} /><span>{error}</span></div>
        </div>
      )}
      {success && (
        <div className="form-feedback success" role="status">
          <div className="form-feedback-head"><CheckCircle2 size={15} /><span>{success}</span></div>
        </div>
      )}

      <div className="admin-table-wrap" style={{ marginTop: '1.5rem' }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Category</th>
              <th>Slug</th>
              <th>Projects</th>
              <th>Order</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {categories.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', color: 'var(--ink-muted)', padding: '2rem' }}>
                  No categories yet. Add your first category above.
                </td>
              </tr>
            ) : (
              categories.map((cat) => (
                <tr key={cat.id}>
                  <td>
                    <strong>{cat.name}</strong>
                    {cat.description && (
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{cat.description}</div>
                    )}
                  </td>
                  <td><code>{cat.slug}</code></td>
                  <td><span className="tech-tag">{cat.project_count ?? 0}</span></td>
                  <td>{cat.display_order}</td>
                  <td>
                    <div className="table-actions">
                      <button type="button" className="copy-mini-btn" onClick={() => startEdit(cat)}>
                        <Edit3 size={12} />
                        Edit
                      </button>
                      <button type="button" className="copy-mini-btn danger" onClick={() => handleDelete(cat)}>
                        <Trash2 size={12} />
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
