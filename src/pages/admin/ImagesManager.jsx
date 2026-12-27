import React, { useEffect, useState } from 'react';
import { AlertCircle, Image as ImageIcon, Star, Trash2 } from 'lucide-react';
import { apiRequest, resolveMediaUrl } from '../../lib/api';

export function ImagesManager({ onChanged }) {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadImages = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/api/admin/projects/images/all');
      setImages(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setError(err.message || 'Unable to load project images.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadImages();
  }, []);

  const handleDelete = async (img) => {
    if (!window.confirm('Delete this image permanently from database and storage?')) return;
    setError('');
    try {
      await apiRequest(`/api/admin/projects/images/${img.id}`, { method: 'DELETE' });
      await loadImages();
      if (onChanged) await onChanged();
    } catch (err) {
      setError(err.message || 'Failed to delete image.');
    }
  };

  const handlePrimary = async (img) => {
    setError('');
    try {
      await apiRequest(`/api/admin/projects/${img.project_id}/images/${img.id}/primary`, {
        method: 'PATCH'
      });
      await loadImages();
      if (onChanged) await onChanged();
    } catch (err) {
      setError(err.message || 'Failed to update primary image.');
    }
  };

  return (
    <div className="admin-panel">
      <div className="admin-panel-head">
        <div>
          <span className="kicker">
            <span className="kicker-dot" />
            Persistent Media Library
          </span>
          <h2 className="admin-panel-title">MANAGE PROJECT IMAGES</h2>
        </div>
      </div>

      {error && (
        <div className="form-feedback error" role="alert" style={{ marginBottom: '1rem' }}>
          <div className="form-feedback-head"><AlertCircle size={15} /><span>{error}</span></div>
        </div>
      )}

      {loading ? (
        <p style={{ color: 'var(--ink-muted)' }}>Loading screenshots...</p>
      ) : images.length === 0 ? (
        <div className="works-state-box">
          <ImageIcon size={24} />
          <div>
            <strong>No gallery screenshots uploaded yet</strong>
            <p>Upload thumbnails and multiple screenshots while creating or editing a project.</p>
          </div>
        </div>
      ) : (
        <div className="admin-media-grid">
          {images.map((img) => (
            <div className="admin-media-card" key={img.id}>
              <div className="admin-media-preview">
                <img src={resolveMediaUrl(img.image_url)} alt={img.caption || img.project_title} loading="lazy" />
                {img.is_primary ? (
                  <span className="project-featured-badge" style={{ top: '8px', right: '8px' }}>
                    <Star size={10} fill="currentColor" /> PRIMARY
                  </span>
                ) : null}
              </div>
              <div className="admin-media-meta">
                <strong>{img.project_title}</strong>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.25rem' }}>
                  <span className="tech-tag" style={{ fontSize: '0.62rem', padding: '0.15rem 0.45rem' }}>
                    {img.storage_provider || 'local'}
                  </span>
                  <div style={{ display: 'flex', gap: '0.35rem' }}>
                    {!img.is_primary && (
                      <button
                        type="button"
                        className="copy-mini-btn"
                        onClick={() => handlePrimary(img)}
                        title="Set as primary screenshot"
                      >
                        <Star size={11} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="copy-mini-btn danger"
                      onClick={() => handleDelete(img)}
                      title="Delete image"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
