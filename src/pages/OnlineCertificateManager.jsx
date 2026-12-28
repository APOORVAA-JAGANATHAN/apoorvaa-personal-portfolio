import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Calendar,
  Download,
  Edit3,
  ExternalLink,
  FileBadge,
  FileText,
  ImagePlus,
  LogIn,
  LogOut,
  Plus,
  Save,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { formatDisplayDate } from '../lib/api';
import {
  CERTIFICATE_BUCKET,
  CERTIFICATE_MAX_BYTES,
  CERTIFICATE_MIME_TYPES,
  isSupabaseConfigured,
  supabase
} from '../lib/supabase';

const EMPTY_FORM = {
  title: '',
  issuer: '',
  category: 'Certification',
  completion_date: '',
  certificate_id: '',
  verification_url: '',
  description: '',
  published: true
};

const CATEGORY_OPTIONS = ['Certification', 'Course', 'Internship', 'Workshop', 'Academic'];

function isPdf(certificate) {
  return certificate.file_type === 'application/pdf';
}

function getFileExtension(file) {
  return {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'application/pdf': 'pdf'
  }[file.type];
}

function getErrorMessage(error) {
  return error?.message || 'The certificate operation failed.';
}

async function hasValidCertificateSignature(nextFile) {
  if (!nextFile) return true;
  const bytes = new Uint8Array(await nextFile.slice(0, 12).arrayBuffer());
  if (nextFile.type === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (nextFile.type === 'image/png') {
    return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  if (nextFile.type === 'image/webp') {
    const header = String.fromCharCode(...bytes);
    return header.slice(0, 4) === 'RIFF' && header.slice(8, 12) === 'WEBP';
  }
  if (nextFile.type === 'application/pdf') {
    return String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-';
  }
  return false;
}

export function OnlineCertificateManager({ embedded = false, session: externalSession = null } = {}) {
  const [internalSession, setInternalSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(!embedded);
  const [authError, setAuthError] = useState('');
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [file, setFile] = useState(null);
  const [filePreview, setFilePreview] = useState('');
  const [preview, setPreview] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const inputRef = useRef(null);

  const session = embedded ? externalSession : internalSession;
  const setSession = setInternalSession;
  const isAdmin = session?.user?.app_metadata?.portfolio_admin === true;

  useEffect(() => {
    if (embedded) {
      setAuthLoading(false);
      return undefined;
    }
    if (!supabase) {
      setAuthLoading(false);
      return undefined;
    }

    let active = true;
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) throw sessionError;
      if (!data.session) {
        setSession(null);
        setAuthLoading(false);
        return;
      }
      return supabase.auth.getUser().then(({ data: userData, error: userError }) => {
        if (userError) throw userError;
        if (active) setSession({ ...data.session, user: userData.user });
      });
    }).then(() => {
      if (!active) return;
      setAuthLoading(false);
    }).catch((sessionError) => {
      if (!active) return;
      setSession(null);
      setAuthError(getErrorMessage(sessionError));
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (_event === 'INITIAL_SESSION') return;
      setSession(nextSession);
      setAuthLoading(false);
      setAuthError('');
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [embedded]);

  useEffect(() => {
    if (!isAdmin || !supabase) return undefined;
    let active = true;

    const loadCertificates = async () => {
      setLoading(true);
      setError('');
      const { data, error: queryError } = await supabase
        .from('certificates')
        .select('*')
        .order('completion_date', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false });
      if (queryError) throw queryError;

      const resolved = await Promise.all((data || []).map(async (certificate) => {
        const [viewResponse, downloadResponse] = await Promise.all([
          supabase.storage.from(CERTIFICATE_BUCKET).createSignedUrl(certificate.storage_path, 3600),
          supabase.storage.from(CERTIFICATE_BUCKET).createSignedUrl(
            certificate.storage_path,
            3600,
            { download: true }
          )
        ]);
        if (viewResponse.error) throw viewResponse.error;
        if (downloadResponse.error) throw downloadResponse.error;
        return {
          ...certificate,
          file_url: viewResponse.data.signedUrl,
          download_url: downloadResponse.data.signedUrl
        };
      }));

      if (active) setCertificates(resolved);
    };

    loadCertificates()
      .catch((loadError) => {
        if (active) setError(getErrorMessage(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAdmin, session?.user?.id]);

  useEffect(() => () => {
    if (filePreview) URL.revokeObjectURL(filePreview);
  }, [filePreview]);

  const categories = useMemo(
    () => ['All', ...new Set(certificates.map((item) => item.category).filter(Boolean))],
    [certificates]
  );
  const [activeCategory, setActiveCategory] = useState('All');
  const visibleCertificates = certificates.filter(
    (certificate) => activeCategory === 'All' || certificate.category === activeCategory
  );

  const clearSelectedFile = () => {
    if (filePreview) URL.revokeObjectURL(filePreview);
    setFile(null);
    setFilePreview('');
  };

  const resetForm = () => {
    clearSelectedFile();
    setEditing(null);
    setForm(EMPTY_FORM);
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
    setEditing(certificate);
    setForm({
      title: certificate.title || '',
      issuer: certificate.issuer || '',
      category: certificate.category || 'Certification',
      completion_date: certificate.completion_date || '',
      certificate_id: certificate.certificate_id || '',
      verification_url: certificate.verification_url || '',
      description: certificate.description || '',
      published: Boolean(certificate.published)
    });
    setFormOpen(true);
    setNotice('');
  };

  const handleFile = (event) => {
    const nextFile = event.target.files?.[0];
    event.target.value = '';
    if (!nextFile) return;
    if (!CERTIFICATE_MIME_TYPES.includes(nextFile.type)) {
      setError('Choose a JPG, PNG, WebP, or PDF certificate.');
      return;
    }
    if (nextFile.size > CERTIFICATE_MAX_BYTES) {
      setError('Certificate files must be 8 MB or smaller.');
      return;
    }
    clearSelectedFile();
    setError('');
    setFile(nextFile);
    setFilePreview(URL.createObjectURL(nextFile));
  };

  const signCertificateUrls = async (storagePath) => {
    const [viewResponse, downloadResponse] = await Promise.all([
      supabase.storage.from(CERTIFICATE_BUCKET).createSignedUrl(storagePath, 3600),
      supabase.storage.from(CERTIFICATE_BUCKET).createSignedUrl(
        storagePath,
        3600,
        { download: true }
      )
    ]);
    if (viewResponse.error) throw viewResponse.error;
    if (downloadResponse.error) throw downloadResponse.error;
    return {
      file_url: viewResponse.data.signedUrl,
      download_url: downloadResponse.data.signedUrl
    };
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    setAuthError('');
    if (!supabase) return;

    try {
      const { data, error: loginError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password
      });
      if (loginError) {
        setAuthError(getErrorMessage(loginError));
        return;
      }
      if (data.user?.app_metadata?.portfolio_admin !== true) {
        const { error: logoutError } = await supabase.auth.signOut();
        setAuthError(logoutError
          ? `This account is not authorized, and sign out failed: ${logoutError.message}`
          : 'This account is not authorized to manage portfolio certificates.');
        return;
      }
      setSession(data.session);
      setPassword('');
    } catch (loginError) {
      setAuthError(getErrorMessage(loginError));
    }
  };

  const handleLogout = async () => {
    if (!supabase) return;
    try {
      const { error: logoutError } = await supabase.auth.signOut();
      if (logoutError) {
        setAuthError(getErrorMessage(logoutError));
        return;
      }
      setSession(null);
      setCertificates([]);
      resetForm();
    } catch (logoutError) {
      setAuthError(getErrorMessage(logoutError));
    }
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
    if (form.verification_url && !/^https?:\/\//i.test(form.verification_url.trim())) {
      setError('Verification URL must begin with http:// or https://.');
      return;
    }
    if (file && !(await hasValidCertificateSignature(file))) {
      setError('The selected file content does not match its declared file type.');
      return;
    }

    setSaving(true);
    let uploadedPath = '';
    let recordSaved = false;
    try {
      if (file) {
        const nextStoragePath = `${session.user.id}/${crypto.randomUUID()}.${getFileExtension(file)}`;
        const { error: uploadError } = await supabase.storage
          .from(CERTIFICATE_BUCKET)
          .upload(nextStoragePath, file, {
            cacheControl: '3600',
            contentType: file.type,
            upsert: false
          });
        if (uploadError) throw uploadError;
        uploadedPath = nextStoragePath;
      }

      const record = {
        title: form.title.trim(),
        issuer: form.issuer.trim(),
        category: form.category.trim() || 'Certification',
        completion_date: form.completion_date || null,
        certificate_id: form.certificate_id.trim() || null,
        verification_url: form.verification_url.trim() || null,
        description: form.description.trim(),
        published: Boolean(form.published),
        updated_at: new Date().toISOString(),
        ...(uploadedPath
          ? {
              storage_path: uploadedPath,
              file_type: file.type
            }
          : {})
      };

      const result = editing
        ? await supabase.from('certificates').update(record).eq('id', editing.id).select().single()
        : await supabase.from('certificates').insert(record).select().single();

      if (result.error) throw result.error;
      recordSaved = true;
      const signedUrls = await signCertificateUrls(result.data.storage_path);

      let cleanupNotice = '';
      if (editing && uploadedPath && editing.storage_path) {
        const { error: cleanupError } = await supabase.storage
          .from(CERTIFICATE_BUCKET)
          .remove([editing.storage_path]);
        if (cleanupError) {
          cleanupNotice = ` Certificate updated, but the previous private file could not be removed: ${cleanupError.message}`;
        }
      }

      setCertificates((current) => {
        const updated = editing
          ? current.map((item) => item.id === result.data.id ? { ...result.data, ...signedUrls } : item)
          : [{ ...result.data, ...signedUrls }, ...current];
        return updated.sort((a, b) =>
          String(b.completion_date || '').localeCompare(String(a.completion_date || '')) ||
          String(b.created_at || '').localeCompare(String(a.created_at || ''))
        );
      });
      setNotice(`${editing ? 'Certificate updated.' : 'Certificate uploaded and published.'}${cleanupNotice}`);
      resetForm();
    } catch (saveError) {
      if (uploadedPath && !recordSaved) {
        try {
          const { error: cleanupError } = await supabase.storage
            .from(CERTIFICATE_BUCKET)
            .remove([uploadedPath]);
          if (cleanupError) {
            setError(`${getErrorMessage(saveError)} Uploaded file cleanup failed: ${cleanupError.message}`);
            return;
          }
        } catch (cleanupError) {
          setError(`${getErrorMessage(saveError)} Uploaded file cleanup failed: ${getErrorMessage(cleanupError)}`);
          return;
        }
      }
      setError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  const deleteCertificate = async () => {
    if (!deleteTarget) return;
    setError('');
    try {
      const { error: deleteError } = await supabase
        .from('certificates')
        .delete()
        .eq('id', deleteTarget.id)
        .select('id')
        .single();
      if (deleteError) throw deleteError;

      const deleted = deleteTarget;
      const { error: storageError } = await supabase.storage
        .from(CERTIFICATE_BUCKET)
        .remove([deleted.storage_path]);
      setCertificates((current) => current.filter((item) => item.id !== deleted.id));
      setDeleteTarget(null);
      setNotice(storageError
        ? `Certificate deleted and unpublished, but its private file could not be removed: ${storageError.message}`
        : 'Certificate deleted and removed from the public gallery.');
    } catch (deleteError) {
      setError(getErrorMessage(deleteError));
    }
  };

  if (!embedded && authLoading) {
    return <main className="container section-block"><p>Checking admin session...</p></main>;
  }

  if (!embedded && (!isSupabaseConfigured || !supabase)) {
    return (
      <div className="graph-paper" style={{ minHeight: '100vh' }}>
        <div className="paper-grain" aria-hidden="true" />
        <main className="container section-block">
          <div className="admin-panel online-admin-notice">
            <h1 className="admin-panel-title">ONLINE MANAGER NOT CONFIGURED</h1>
            <p>Set the public Supabase URL and anon key in the Vite environment, then configure the certificate schema and policies.</p>
            <Link to="/" className="btn-editorial btn-secondary"><ArrowLeft size={14} /> Return to portfolio</Link>
          </div>
        </main>
      </div>
    );
  }

  const content = (
    <>
            <section className="admin-panel online-manager-intro">
              <div>
                <span className="kicker"><span className="kicker-dot" />Supabase Storage &amp; Database</span>
                <h1 className="admin-panel-title">CERTIFICATE COLLECTION</h1>
                <p>Published certificates appear in the portfolio immediately, without a rebuild or redeploy.</p>
              </div>
              {!formOpen && <button type="button" className="btn-editorial btn-primary" onClick={startAdd}><Plus size={15} /> Add certificate</button>}
            </section>

            {error && <div className="form-feedback error online-manager-feedback" role="alert"><AlertCircle size={16} />{error}</div>}
            {notice && <div className="form-feedback success online-manager-feedback" role="status">{notice}</div>}

            {formOpen && (
              <form className="admin-panel online-certificate-form" onSubmit={saveCertificate} noValidate>
                <div className="admin-panel-head">
                  <div>
                    <span className="kicker"><span className="kicker-dot" />{editing ? 'Update credential' : 'New credential'}</span>
                    <h2 className="admin-panel-title">{editing ? 'EDIT CERTIFICATE' : 'ADD CERTIFICATE'}</h2>
                  </div>
                  <button type="button" className="btn-editorial btn-secondary" onClick={resetForm}>Cancel</button>
                </div>
                <div className="admin-form-grid">
                  <div className="form-field">
                    <label htmlFor="online-cert-title">Certificate title *</label>
                    <input id="online-cert-title" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required />
                  </div>
                  <div className="form-field">
                    <label htmlFor="online-cert-issuer">Issuing organisation *</label>
                    <input id="online-cert-issuer" value={form.issuer} onChange={(event) => setForm({ ...form, issuer: event.target.value })} required />
                  </div>
                  <div className="form-field">
                    <label htmlFor="online-cert-category">Category</label>
                    <input id="online-cert-category" list="online-certificate-categories" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} />
                    <datalist id="online-certificate-categories">{CATEGORY_OPTIONS.map((category) => <option key={category} value={category} />)}</datalist>
                  </div>
                  <div className="form-field">
                    <label htmlFor="online-cert-date">Completion date</label>
                    <input id="online-cert-date" type="date" value={form.completion_date} onChange={(event) => setForm({ ...form, completion_date: event.target.value })} />
                  </div>
                  <div className="form-field">
                    <label htmlFor="online-cert-id">Certificate ID (optional)</label>
                    <input id="online-cert-id" value={form.certificate_id} onChange={(event) => setForm({ ...form, certificate_id: event.target.value })} />
                  </div>
                  <div className="form-field">
                    <label htmlFor="online-cert-url">Verification URL (optional)</label>
                    <input id="online-cert-url" type="url" placeholder="https://" value={form.verification_url} onChange={(event) => setForm({ ...form, verification_url: event.target.value })} />
                  </div>
                  <div className="form-field span-2">
                    <label htmlFor="online-cert-description">Description</label>
                    <textarea id="online-cert-description" rows={3} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
                  </div>
                  <div className="form-field span-2">
                    <label htmlFor="online-cert-file">Certificate file *</label>
                    <div className="certificate-upload-row">
                      {(filePreview || editing?.file_url) && (
                        <div className="certificate-upload-preview">
                          {(file?.type === 'application/pdf' || (!file && isPdf(editing)))
                            ? <FileText size={32} />
                            : <img src={filePreview || editing.file_url} alt="Certificate preview" />}
                          <span>{file?.name || editing?.storage_path?.split('/').pop()}</span>
                        </div>
                      )}
                      <input id="online-cert-file" ref={inputRef} type="file" accept={CERTIFICATE_MIME_TYPES.join(',')} hidden onChange={handleFile} />
                      <button type="button" className="btn-editorial btn-secondary" onClick={() => inputRef.current?.click()}>
                        {file || editing ? <Upload size={15} /> : <ImagePlus size={15} />}
                        {file || editing ? 'Choose replacement' : 'Choose file'}
                      </button>
                      <span className="form-note">JPG, PNG, WebP or PDF · max 8 MB</span>
                    </div>
                  </div>
                  <div className="form-field span-2">
                    <label className="featured-toggle-box">
                      <input type="checkbox" checked={form.published} onChange={(event) => setForm({ ...form, published: event.target.checked })} />
                      <span><strong>Published</strong><small style={{ display: 'block', color: 'var(--ink-muted)', fontWeight: 400 }}>Published certificates are visible to portfolio visitors.</small></span>
                    </label>
                  </div>
                </div>
                <div className="form-submit-row">
                  <span className="form-note">File uploads use the private Supabase bucket; access follows database and storage policies.</span>
                  <button type="submit" className="btn-editorial btn-primary" disabled={saving}>
                    <Save size={15} /> {saving ? 'Saving...' : editing ? 'Save changes' : 'Upload certificate'}
                  </button>
                </div>
              </form>
            )}

            <section className="admin-panel online-certificate-list">
              <div className="admin-panel-head">
                <h2 className="admin-panel-title">CERTIFICATES ({certificates.length})</h2>
                <div className="works-filter-bar" role="group" aria-label="Filter certificates by category">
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
              {loading ? <p>Loading certificates...</p> : visibleCertificates.length ? (
                <div className="certificate-admin-grid">
                  {visibleCertificates.map((certificate) => (
                    <article className="certificate-admin-card" key={certificate.id}>
                      <div className="certificate-admin-preview">
                        {isPdf(certificate)
                          ? <FileBadge size={36} />
                          : <img src={certificate.file_url} alt={`${certificate.title} certificate`} loading="lazy" />}
                        <span className="tech-tag tech-tag-dark">{isPdf(certificate) ? 'PDF' : 'IMAGE'}</span>
                      </div>
                      <div className="certificate-admin-copy">
                        <span className="tech-tag">{certificate.category}</span>
                        <h3>{certificate.title}</h3>
                        <p>{certificate.issuer}</p>
                        {certificate.completion_date && (
                          <span className="certificate-admin-date"><Calendar size={12} />{formatDisplayDate(certificate.completion_date)}</span>
                        )}
                        <span className={`tech-tag ${certificate.published ? '' : 'tech-tag-dark'}`}>
                          {certificate.published ? 'Published' : 'Private draft'}
                        </span>
                        <div className="certificate-admin-actions">
                          <button type="button" className="copy-mini-btn" onClick={() => setPreview(certificate)}><ExternalLink size={12} /> Preview</button>
                          <a className="copy-mini-btn" href={certificate.download_url} download><Download size={12} /> Download</a>
                          <button type="button" className="copy-mini-btn" onClick={() => startEdit(certificate)}><Edit3 size={12} /> Edit</button>
                          <button type="button" className="copy-mini-btn danger" onClick={() => setDeleteTarget(certificate)}><Trash2 size={12} /> Delete</button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="works-state-box"><Award size={24} /><div><strong>No certificates found</strong><p>Upload a course, internship, workshop, or certification record.</p></div></div>
              )}
            </section>
    </>
  );

  const modals = (
    <>
      {preview && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Certificate preview" onClick={() => setPreview(null)}>
          <div className="modal-sheet certificate-preview-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <span>{preview.title}</span>
              <button type="button" className="modal-close-btn" aria-label="Close preview" onClick={() => setPreview(null)}><X size={18} /></button>
            </div>
            {isPdf(preview)
              ? <iframe title={`${preview.title} certificate PDF`} src={preview.file_url} />
              : <img src={preview.file_url} alt={`${preview.title} certificate`} />}
            <div className="certificate-preview-footer">
              {preview.verification_url && <a className="btn-editorial btn-secondary" href={preview.verification_url} target="_blank" rel="noreferrer">Verify <ExternalLink size={13} /></a>}
              <a className="btn-editorial btn-primary" href={preview.download_url} download><Download size={14} /> Download</a>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirm certificate deletion" onClick={() => setDeleteTarget(null)}>
          <div className="modal-sheet" style={{ maxWidth: '460px' }} onClick={(event) => event.stopPropagation()}>
            <div className="modal-header"><span>CONFIRM DELETE</span><button type="button" className="modal-close-btn" aria-label="Close delete confirmation" onClick={() => setDeleteTarget(null)}><X size={18} /></button></div>
            <div className="modal-body">
              <p>Delete <strong>{deleteTarget.title}</strong> and remove it from the public portfolio?</p>
              <div className="certificate-form-actions">
                <button type="button" className="btn-editorial btn-secondary" onClick={() => setDeleteTarget(null)}>Cancel</button>
                <button type="button" className="btn-editorial btn-primary" onClick={deleteCertificate}><Trash2 size={14} /> Delete certificate</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );

  if (embedded) {
    return (
      <section aria-label="Online Certificates Manager">
        {content}
        {modals}
      </section>
    );
  }

  return (
    <div className="graph-paper online-certificate-manager" style={{ minHeight: '100vh', paddingBottom: '4rem' }}>
      <div className="paper-grain" aria-hidden="true" />
      <header className="site-header">
        <div className="container nav-inner">
          <Link to="/" className="brand-mark" aria-label="Return to Apoorvaa GJ portfolio">
            <span className="brand-stamp" aria-hidden="true">A</span>
            <span>PERSONAL CERTIFICATE MANAGER</span>
          </Link>
          <div className="online-manager-header-actions">
            {isAdmin && <span className="tech-tag">ADMIN SESSION</span>}
            {isAdmin
              ? <button type="button" className="btn-editorial btn-secondary" onClick={handleLogout}><LogOut size={14} /> Sign out</button>
              : <Link to="/" className="btn-editorial btn-secondary"><ArrowLeft size={14} /> Portfolio</Link>}
          </div>
        </div>
      </header>

      <main className="container online-manager-main">
        {!session ? (
          <section className="admin-panel online-admin-login">
            <span className="kicker"><span className="kicker-dot" />Private Access</span>
            <h1 className="admin-panel-title">ADMIN SIGN IN</h1>
            <p>Sign in with the portfolio admin account to manage certificates.</p>
            {authError && <div className="form-feedback error" role="alert"><AlertCircle size={16} />{authError}</div>}
            <form className="admin-form-grid online-login-form" onSubmit={handleLogin}>
              <div className="form-field span-2">
                <label htmlFor="online-admin-email">Email</label>
                <input id="online-admin-email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
              </div>
              <div className="form-field span-2">
                <label htmlFor="online-admin-password">Password</label>
                <input id="online-admin-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
              </div>
              <button type="submit" className="btn-editorial btn-primary span-2"><LogIn size={15} /> Sign in</button>
            </form>
          </section>
        ) : !isAdmin ? (
          <section className="admin-panel online-admin-notice" role="alert">
            <AlertCircle size={24} />
            <div>
              <h1 className="admin-panel-title">ADMIN ACCESS REQUIRED</h1>
              <p>This account does not have the protected portfolio admin claim. No management controls are available.</p>
              {authError && <p className="form-feedback error">{authError}</p>}
              <button type="button" className="btn-editorial btn-secondary" onClick={handleLogout}><LogOut size={14} /> Sign out</button>
            </div>
          </section>
        ) : content}
      </main>
      {modals}
    </div>
  );
}

export default OnlineCertificateManager;
