import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  Calendar,
  Download,
  Edit3,
  ExternalLink,
  FileBadge,
  FileText,
  ImagePlus,
  Plus,
  Save,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { formatDisplayDate } from '../lib/api';

const EMPTY_FORM = {
  title: '',
  issuer: '',
  category: 'Certification',
  completionDate: '',
  certificateId: '',
  verificationUrl: '',
  description: ''
};

const CERTIFICATE_CATEGORIES = [
  'Certification',
  'Course',
  'Internship',
  'Workshop',
  'Academic'
];

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Could not read "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

function sortNewestFirst(items) {
  return [...items].sort((a, b) =>
    String(b.completionDate || '').localeCompare(String(a.completionDate || ''))
  );
}

function isPdf(certificate) {
  return certificate.fileType === 'application/pdf' ||
    String(certificate.fileUrl || '').toLowerCase().endsWith('.pdf');
}

export function CertificateManager({ onChange }) {
  const [certificates, setCertificates] = useState([]);
  const [activeCategory, setActiveCategory] = useState('All');
  const [formOpen, setFormOpen] = useState(true);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [file, setFile] = useState(null);
  const [filePreview, setFilePreview] = useState('');
  const [preview, setPreview] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const inputRef = useRef(null);

  const loadCertificates = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/__local_manager/certificates');
      const result = await response.json();
      if (!response.ok) throw new Error(result?.message || 'Could not load certificates.json.');
      const entries = Array.isArray(result.data) ? result.data : [];
      setCertificates(entries);
      onChange?.(entries);
    } catch (err) {
      setError(err.message || 'Could not load certificates.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCertificates();
  }, []);

  useEffect(() => () => {
    if (filePreview) URL.revokeObjectURL(filePreview);
  }, [filePreview]);

  const categories = useMemo(
    () => ['All', ...new Set(certificates.map((item) => item.category).filter(Boolean))],
    [certificates]
  );
  const visibleCertificates = useMemo(
    () => sortNewestFirst(certificates).filter(
      (item) => activeCategory === 'All' || item.category === activeCategory
    ),
    [activeCategory, certificates]
  );

  const resetForm = () => {
    if (filePreview) URL.revokeObjectURL(filePreview);
    setEditing(null);
    setForm(EMPTY_FORM);
    setFile(null);
    setFilePreview('');
    setError('');
    setFormOpen(false);
  };

  const startAdd = () => {
    resetForm();
    setFormOpen(true);
    setNotice('');
  };

  const startEdit = (certificate) => {
    resetForm();
    setFormOpen(true);
    setEditing(certificate);
    setForm({
      title: certificate.title || '',
      issuer: certificate.issuer || '',
      category: certificate.category || 'Certification',
      completionDate: certificate.completionDate || '',
      certificateId: certificate.certificateId || '',
      verificationUrl: certificate.verificationUrl || '',
      description: certificate.description || ''
    });
    setNotice('');
  };

  const handleFile = (event) => {
    const nextFile = event.target.files?.[0];
    event.target.value = '';
    if (!nextFile) return;
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(nextFile.type)) {
      setError('Choose a JPG, PNG, WebP, or PDF certificate.');
      return;
    }
    if (nextFile.size > 8 * 1024 * 1024) {
      setError('Certificate files must be 8 MB or smaller.');
      return;
    }
    if (filePreview) URL.revokeObjectURL(filePreview);
    setError('');
    setFile(nextFile);
    setFilePreview(URL.createObjectURL(nextFile));
  };

  const saveCertificate = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');

    if (form.title.trim().length < 2 || form.issuer.trim().length < 2) {
      setError('Enter a certificate title and issuing organization.');
      return;
    }
    if (!editing && !file) {
      setError('Upload a certificate image or PDF before saving.');
      return;
    }
    if (form.verificationUrl && !/^https?:\/\//i.test(form.verificationUrl.trim())) {
      setError('Verification URL must begin with http:// or https://.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        title: form.title.trim(),
        issuer: form.issuer.trim(),
        certificateId: form.certificateId.trim(),
        verificationUrl: form.verificationUrl.trim(),
        description: form.description.trim(),
        fileData: file ? await fileToDataUrl(file) : undefined
      };
      const endpoint = editing
        ? `/__local_manager/certificates/${encodeURIComponent(editing.id)}`
        : '/__local_manager/certificates';
      const response = await fetch(endpoint, {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result?.message || 'Could not save certificate.');
      setNotice(`${editing ? 'Updated' : 'Added'} "${result.data.title}" in src/data/certificates.json.`);
      resetForm();
      await loadCertificates();
    } catch (err) {
      setError(err.message || 'Could not save certificate.');
    } finally {
      setSaving(false);
    }
  };

  const deleteCertificate = async () => {
    if (!deleteTarget) return;
    setError('');
    try {
      const response = await fetch(
        `/__local_manager/certificates/${encodeURIComponent(deleteTarget.id)}`,
        { method: 'DELETE' }
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result?.message || 'Could not delete certificate.');
      setNotice(`Deleted "${deleteTarget.title}" and its asset files.`);
      setDeleteTarget(null);
      await loadCertificates();
    } catch (err) {
      setError(err.message || 'Could not delete certificate.');
    }
  };

  const selectedFileUrl = filePreview || editing?.fileUrl || '';
  const selectedFileIsPdf = file
    ? file.type === 'application/pdf'
    : editing
      ? isPdf(editing)
      : false;

  return (
    <section className="certificate-manager">
      <div className="admin-panel" style={{ marginBottom: '1.25rem' }}>
        <div className="admin-panel-head">
          <div>
            <span className="kicker"><span className="kicker-dot" />Personal Credentials</span>
            <h2 className="admin-panel-title">CERTIFICATE COLLECTION</h2>
            <p className="certificate-manager-intro">
              Upload image or PDF certificates. Files are stored in <code>public/assets/certificates/</code>.
            </p>
          </div>
          {!formOpen && (
            <button type="button" className="btn-editorial btn-primary" onClick={startAdd}>
              <Plus size={15} /> Add Certificate
            </button>
          )}
        </div>

        {error && <div className="form-feedback error" role="alert"><AlertCircle size={16} />{error}</div>}
        {notice && <div className="form-feedback success" role="status">{notice}</div>}

        {formOpen && (
          <form className="certificate-form" onSubmit={saveCertificate} noValidate>
            <div className="admin-form-grid">
              <div className="form-field">
                <label htmlFor="cert-title">Certificate Title *</label>
                <input id="cert-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
              </div>
              <div className="form-field">
                <label htmlFor="cert-issuer">Issuing Organization *</label>
                <input id="cert-issuer" value={form.issuer} onChange={(e) => setForm({ ...form, issuer: e.target.value })} required />
              </div>
              <div className="form-field">
                <label htmlFor="cert-category">Certificate Category</label>
                <input
                  id="cert-category"
                  list="certificate-category-options"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                />
                <datalist id="certificate-category-options">
                  {CERTIFICATE_CATEGORIES.map((category) => <option key={category} value={category} />)}
                </datalist>
              </div>
              <div className="form-field">
                <label htmlFor="cert-date">Date of Completion</label>
                <input id="cert-date" type="date" value={form.completionDate} onChange={(e) => setForm({ ...form, completionDate: e.target.value })} />
              </div>
              <div className="form-field">
                <label htmlFor="cert-id">Certificate ID (Optional)</label>
                <input id="cert-id" value={form.certificateId} onChange={(e) => setForm({ ...form, certificateId: e.target.value })} />
              </div>
              <div className="form-field">
                <label htmlFor="cert-url">Verification URL (Optional)</label>
                <input id="cert-url" type="url" value={form.verificationUrl} onChange={(e) => setForm({ ...form, verificationUrl: e.target.value })} placeholder="https://" />
              </div>
              <div className="form-field span-2">
                <label htmlFor="cert-description">Short Description</label>
                <textarea id="cert-description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="form-field span-2">
                <label>Certificate Image or PDF *</label>
                <div className="certificate-upload-row">
                  {selectedFileUrl && (
                    <div className="certificate-upload-preview">
                      {selectedFileIsPdf
                        ? <FileText size={32} />
                        : <img src={selectedFileUrl} alt="Certificate upload preview" />}
                      <span>{file?.name || editing?.fileUrl?.split('/').pop()}</span>
                    </div>
                  )}
                  <input
                    ref={inputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    hidden
                    onChange={handleFile}
                  />
                  <button type="button" className="btn-editorial btn-secondary" onClick={() => inputRef.current?.click()}>
                    {selectedFileUrl ? <Upload size={15} /> : <ImagePlus size={15} />}
                    {selectedFileUrl ? 'Replace File' : 'Choose File'}
                  </button>
                  <span className="form-note">JPG, PNG, WebP or PDF · max 8 MB</span>
                </div>
              </div>
            </div>
            <div className="form-submit-row">
              <span className="form-note">Updates JSON and copies files into the public assets folder.</span>
              <div className="certificate-form-actions">
                <button type="button" className="btn-editorial btn-secondary" onClick={resetForm}>Cancel</button>
                <button type="submit" className="btn-editorial btn-primary" disabled={saving}>
                  <Save size={15} /> {saving ? 'Saving...' : editing ? 'Save Changes' : 'Save Certificate'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      <div className="admin-panel">
        <div className="admin-panel-head">
          <h3 className="admin-panel-title" style={{ fontSize: '1.45rem' }}>
            CERTIFICATES ({certificates.length})
          </h3>
          <div className="works-filter-bar certificate-filters" role="group" aria-label="Filter certificates by category">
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
          <p>Loading certificates...</p>
        ) : visibleCertificates.length ? (
          <div className="certificate-admin-grid">
            {visibleCertificates.map((certificate) => (
              <article className="certificate-admin-card" key={certificate.id}>
                <div className="certificate-admin-preview">
                  {isPdf(certificate)
                    ? <FileBadge size={36} />
                    : <img src={certificate.fileUrl} alt={`${certificate.title} certificate`} loading="lazy" />}
                  <span className="tech-tag tech-tag-dark">{isPdf(certificate) ? 'PDF' : 'IMAGE'}</span>
                </div>
                <div className="certificate-admin-copy">
                  <span className="tech-tag">{certificate.category || 'Credential'}</span>
                  <h4>{certificate.title}</h4>
                  <p>{certificate.issuer}</p>
                  {certificate.completionDate && <span className="certificate-admin-date"><Calendar size={12} />{formatDisplayDate(certificate.completionDate)}</span>}
                  <div className="certificate-admin-actions">
                    <button type="button" className="copy-mini-btn" onClick={() => setPreview(certificate)}><ExternalLink size={12} /> Preview</button>
                    <a className="copy-mini-btn" href={certificate.fileUrl} download><Download size={12} /> Download</a>
                    <button type="button" className="copy-mini-btn" onClick={() => startEdit(certificate)}><Edit3 size={12} /> Edit</button>
                    <button type="button" className="copy-mini-btn danger" onClick={() => setDeleteTarget(certificate)}><Trash2 size={12} /> Delete</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="works-state-box">
            <Award size={24} />
            <div><strong>No certificates in this category yet</strong><p>Add your course, workshop, internship, or certification records above.</p></div>
          </div>
        )}
      </div>

      {preview && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Certificate preview" onClick={() => setPreview(null)}>
          <div className="modal-sheet certificate-preview-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <span>{preview.title}</span>
              <button type="button" className="modal-close-btn" aria-label="Close certificate preview" onClick={() => setPreview(null)}><X size={18} /></button>
            </div>
            {isPdf(preview)
              ? <iframe title={`${preview.title} certificate PDF`} src={preview.fileUrl} />
              : <img src={preview.fileUrl} alt={`${preview.title} certificate`} />}
            <div className="certificate-preview-footer">
              {preview.verificationUrl && <a className="btn-editorial btn-secondary" href={preview.verificationUrl} target="_blank" rel="noreferrer">Verify <ExternalLink size={13} /></a>}
              <a className="btn-editorial btn-primary" href={preview.fileUrl} download><Download size={14} /> Download</a>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirm certificate deletion" onClick={() => setDeleteTarget(null)}>
          <div className="modal-sheet" style={{ maxWidth: '460px' }} onClick={(event) => event.stopPropagation()}>
            <div className="modal-header"><span>CONFIRM DELETE</span><button type="button" className="modal-close-btn" aria-label="Close delete confirmation" onClick={() => setDeleteTarget(null)}><X size={18} /></button></div>
            <div className="modal-body">
              <p>Delete <strong>{deleteTarget.title}</strong> and its saved certificate file?</p>
              <div className="certificate-form-actions">
                <button type="button" className="btn-editorial btn-secondary" onClick={() => setDeleteTarget(null)}>Cancel</button>
                <button type="button" className="btn-editorial btn-primary" onClick={deleteCertificate}><Trash2 size={14} /> Delete Certificate</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default CertificateManager;
