import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Cloud,
  Edit3,
  ExternalLink,
  FolderKanban,
  HardDrive,
  Image as ImageIcon,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Plus,
  Star,
  Tags,
  Trash2,
  User,
  X
} from 'lucide-react';
import { apiRequest, formatDisplayDate, getProjectThumbnail } from '../../lib/api';
import { AdminLogin } from './AdminLogin';
import { ProjectForm } from './ProjectForm';
import { CategoriesManager } from './CategoriesManager';
import { ImagesManager } from './ImagesManager';
import { ProfileManager } from './ProfileManager';

const NAV_TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'projects', label: 'Manage Projects', icon: FolderKanban },
  { id: 'add', label: 'Add New Project', icon: Plus },
  { id: 'images', label: 'Project Images', icon: ImageIcon },
  { id: 'categories', label: 'Categories', icon: Tags },
  { id: 'profile', label: 'Profile', icon: User }
];

export function AdminDashboard() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [tab, setTab] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [overview, setOverview] = useState(null);
  const [projects, setProjects] = useState([]);
  const [categories, setCategories] = useState([]);
  const [editingProject, setEditingProject] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [dataError, setDataError] = useState('');
  const [loadingData, setLoadingData] = useState(false);

  // Verify existing session on mount
  useEffect(() => {
    let active = true;
    apiRequest('/api/auth/me')
      .then((res) => {
        if (active) setUser(res?.data?.user || null);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setAuthChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const refreshAll = useCallback(async () => {
    setLoadingData(true);
    setDataError('');
    try {
      const [ovRes, projRes, catRes] = await Promise.all([
        apiRequest('/api/admin/overview'),
        apiRequest('/api/admin/projects?sort=latest'),
        apiRequest('/api/admin/categories')
      ]);
      setOverview(ovRes?.data || null);
      setProjects(Array.isArray(projRes?.data) ? projRes.data : []);
      setCategories(Array.isArray(catRes?.data) ? catRes.data : []);
    } catch (err) {
      if (err.status === 401) {
        setUser(null);
      } else {
        setDataError(err.message || 'Unable to load dashboard data.');
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (user) refreshAll();
  }, [user, refreshAll]);

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session state even if network dropped
    }
    setUser(null);
    setOverview(null);
    setProjects([]);
    setCategories([]);
    setEditingProject(null);
  };

  const handleToggleFeatured = async (proj) => {
    setDataError('');
    try {
      await apiRequest(`/api/admin/projects/${proj.id}/featured`, {
        method: 'PATCH',
        body: { is_featured: !proj.is_featured }
      });
      await refreshAll();
    } catch (err) {
      setDataError(err.message || 'Failed to update featured flag.');
    }
  };

  const confirmDeleteProject = async () => {
    if (!deleteTarget) return;
    setDataError('');
    try {
      await apiRequest(`/api/admin/projects/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      await refreshAll();
    } catch (err) {
      setDataError(err.message || 'Failed to delete project.');
      setDeleteTarget(null);
    }
  };

  const openEdit = (proj) => {
    setEditingProject(proj);
    setTab('edit');
    setSidebarOpen(false);
  };

  const goTab = (nextTab) => {
    if (nextTab !== 'edit') setEditingProject(null);
    setTab(nextTab);
    setSidebarOpen(false);
  };

  if (authChecking) {
    return (
      <div className="graph-paper admin-login-page">
        <div className="works-state-box">
          <Loader2 size={22} className="spin-icon" />
          <strong>Verifying admin session...</strong>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AdminLogin onSuccess={(u) => setUser(u)} />;
  }

  const counts = overview?.counts || {};
  const storage = overview?.storage || null;

  return (
    <div className="graph-paper admin-shell">
      <div className="paper-grain" aria-hidden="true" />

      {/* Mobile Top Bar */}
      <header className="admin-mobile-bar">
        <div className="brand-mark">
          <span className="brand-stamp" aria-hidden="true">A</span>
          <span>ADMIN</span>
        </div>
        <button
          type="button"
          className="mobile-toggle"
          style={{ display: 'inline-flex' }}
          onClick={() => setSidebarOpen((p) => !p)}
          aria-label="Toggle dashboard navigation"
        >
          {sidebarOpen ? <X size={19} /> : <Menu size={19} />}
        </button>
      </header>

      {/* Sidebar Navigation */}
      <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="admin-sidebar-brand">
          <Link to="/" className="brand-mark" style={{ color: '#fff' }}>
            <span className="brand-stamp" style={{ background: '#d92323', borderColor: '#d92323' }}>A</span>
            <span>APOORVAA GJ</span>
          </Link>
          <span className="admin-role-pill">{user.role}</span>
        </div>

        <nav className="admin-nav" aria-label="Admin sections">
          {NAV_TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id || (tab === 'edit' && item.id === 'projects');
            return (
              <button
                type="button"
                key={item.id}
                className={`admin-nav-btn ${active ? 'active' : ''}`}
                onClick={() => goTab(item.id)}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="admin-sidebar-foot">
          <div className="admin-user-chip">
            <strong>{user.full_name}</strong>
            <small>{user.email}</small>
          </div>
          <Link to="/" className="admin-nav-btn" style={{ padding: '0.55rem 0.7rem' }}>
            <ExternalLink size={15} />
            <span>View Live Portfolio</span>
          </Link>
          <button
            type="button"
            className="admin-nav-btn admin-logout-btn"
            onClick={handleLogout}
          >
            <LogOut size={15} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="admin-main">
        {dataError && (
          <div className="form-feedback error" role="alert" style={{ marginBottom: '1.25rem' }}>
            <div className="form-feedback-head">
              <AlertCircle size={16} />
              <span>API Error</span>
            </div>
            <span>{dataError}</span>
          </div>
        )}

        {/* Storage Status Notice */}
        {storage && !storage.isProductionReady && (
          <div className="admin-storage-banner">
            <AlertTriangle size={18} />
            <div>
              <strong>Storage Mode: Local Disk (Development Only)</strong>
              <p>{storage.warning}</p>
            </div>
          </div>
        )}

        {/* TAB: OVERVIEW */}
        {tab === 'overview' && (
          <div className="admin-stack">
            <div className="admin-panel-head" style={{ borderBottom: '2px solid var(--ink)', paddingBottom: '1rem' }}>
              <div>
                <span className="kicker">
                  <span className="kicker-dot pulse" />
                  Control Center &bull; {user.full_name}
                </span>
                <h1 className="admin-panel-title" style={{ fontSize: 'clamp(2rem, 4vw, 3.1rem)' }}>
                  DASHBOARD OVERVIEW
                </h1>
              </div>
              <button
                type="button"
                className="btn-editorial btn-primary"
                onClick={() => goTab('add')}
              >
                <Plus size={15} />
                Add New Project
              </button>
            </div>

            {/* KPI Grid */}
            <div className="admin-kpi-grid">
              <div className="admin-kpi-card">
                <span>Total Projects</span>
                <strong>{counts.projects_count ?? projects.length}</strong>
              </div>
              <div className="admin-kpi-card accent">
                <span>Featured Builds</span>
                <strong>{counts.featured_projects_count ?? 0}</strong>
              </div>
              <div className="admin-kpi-card">
                <span>Categories</span>
                <strong>{counts.categories_count ?? categories.length}</strong>
              </div>
              <div className="admin-kpi-card">
                <span>Uploaded Images</span>
                <strong>{counts.project_images_count ?? 0}</strong>
              </div>
              <div className="admin-kpi-card">
                <span>New Enquiries</span>
                <strong>{counts.messages_new ?? 0}</strong>
              </div>
              <div className="admin-kpi-card">
                <span>Image Storage</span>
                <strong style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  {storage?.provider === 'cloudinary' ? <Cloud size={18} color="#166534" /> : <HardDrive size={18} color="#d92323" />}
                  {storage?.provider === 'cloudinary' ? 'Cloudinary' : 'Local Dev'}
                </strong>
              </div>
            </div>

            {/* Recent Projects Quick List */}
            <div className="admin-panel">
              <div className="admin-panel-head">
                <h2 className="admin-panel-title" style={{ fontSize: '1.45rem' }}>
                  RECENT PROJECTS
                </h2>
                <button type="button" className="copy-mini-btn" onClick={() => goTab('projects')}>
                  Manage All
                  <ArrowUpRight size={12} />
                </button>
              </div>
              {loadingData ? (
                <p style={{ color: 'var(--ink-muted)' }}>Refreshing...</p>
              ) : projects.length === 0 ? (
                <p style={{ color: 'var(--ink-muted)' }}>
                  No projects in MySQL yet. Click <strong>Add New Project</strong> to publish your first project.
                </p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Project</th>
                        <th>Category</th>
                        <th>Status</th>
                        <th>Featured</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {projects.slice(0, 5).map((p) => (
                        <tr key={p.id}>
                          <td><strong>{p.title}</strong></td>
                          <td>{p.category_name || '—'}</td>
                          <td><span className="tech-tag">{p.project_status || 'Completed'}</span></td>
                          <td>
                            {p.is_featured ? (
                              <span className="tech-tag" style={{ background: 'var(--red)', color: '#fff', borderColor: 'var(--red)' }}>
                                <Star size={11} fill="currentColor" /> Featured
                              </span>
                            ) : '—'}
                          </td>
                          <td>
                            <div className="table-actions">
                              <button type="button" className="copy-mini-btn" onClick={() => openEdit(p)}>
                                <Edit3 size={12} /> Edit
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
          </div>
        )}

        {/* TAB: MANAGE PROJECTS */}
        {tab === 'projects' && (
          <div className="admin-panel">
            <div className="admin-panel-head">
              <div>
                <span className="kicker">
                  <span className="kicker-dot" />
                  Latest First &bull; {projects.length} Total
                </span>
                <h1 className="admin-panel-title">MANAGE PROJECTS</h1>
              </div>
              <button
                type="button"
                className="btn-editorial btn-primary"
                onClick={() => goTab('add')}
              >
                <Plus size={15} />
                Add New Project
              </button>
            </div>

            {projects.length === 0 ? (
              <div className="works-state-box">
                <FolderKanban size={24} />
                <div>
                  <strong>No projects found</strong>
                  <p>Add your first project using the button above.</p>
                </div>
              </div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Thumbnail</th>
                      <th>Title &amp; Category</th>
                      <th>Status / Date</th>
                      <th>Featured</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {projects.map((p) => {
                      const thumb = getProjectThumbnail(p);
                      return (
                        <tr key={p.id}>
                          <td style={{ width: '96px' }}>
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={p.title}
                                style={{ width: '80px', height: '50px', objectFit: 'cover', border: '1px solid var(--ink)' }}
                              />
                            ) : (
                              <div className="admin-thumb-empty">No Img</div>
                            )}
                          </td>
                          <td>
                            <strong>{p.title}</strong>
                            <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                              {p.category_name || 'Uncategorized'} &bull; {(p.images || []).length} screenshots
                            </div>
                          </td>
                          <td>
                            <span className="tech-tag">{p.project_status || 'Completed'}</span>
                            {p.completion_date && (
                              <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginTop: '0.25rem' }}>
                                {formatDisplayDate(p.completion_date)}
                              </div>
                            )}
                          </td>
                          <td>
                            <button
                              type="button"
                              className={`copy-mini-btn ${p.is_featured ? 'featured-on' : ''}`}
                              onClick={() => handleToggleFeatured(p)}
                              title="Toggle Featured status"
                            >
                              <Star size={12} fill={p.is_featured ? 'currentColor' : 'none'} />
                              {p.is_featured ? 'Featured' : 'Mark'}
                            </button>
                          </td>
                          <td>
                            <div className="table-actions">
                              <Link
                                to={`/projects/${p.slug}`}
                                className="copy-mini-btn"
                                title="View public details page"
                              >
                                <ExternalLink size={12} />
                                View
                              </Link>
                              <button type="button" className="copy-mini-btn" onClick={() => openEdit(p)}>
                                <Edit3 size={12} />
                                Edit
                              </button>
                              <button
                                type="button"
                                className="copy-mini-btn danger"
                                onClick={() => setDeleteTarget(p)}
                              >
                                <Trash2 size={12} />
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB: ADD NEW PROJECT */}
        {tab === 'add' && (
          <ProjectForm
            project={null}
            categories={categories}
            onSaved={async () => {
              await refreshAll();
              setTab('projects');
            }}
            onCancel={() => goTab('projects')}
          />
        )}

        {/* TAB: EDIT PROJECT */}
        {tab === 'edit' && editingProject && (
          <ProjectForm
            project={editingProject}
            categories={categories}
            onSaved={async () => {
              await refreshAll();
              setTab('projects');
              setEditingProject(null);
            }}
            onCancel={() => goTab('projects')}
          />
        )}

        {/* TAB: PROJECT IMAGES */}
        {tab === 'images' && <ImagesManager onChanged={refreshAll} />}

        {/* TAB: CATEGORIES */}
        {tab === 'categories' && (
          <CategoriesManager categories={categories} onRefresh={refreshAll} />
        )}

        {/* TAB: PROFILE */}
        {tab === 'profile' && <ProfileManager />}
      </main>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setDeleteTarget(null)}
        >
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
                Permanently delete <strong>&ldquo;{deleteTarget.title}&rdquo;</strong> and all of its uploaded images? This will remove it from the public portfolio immediately.
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                <button type="button" className="btn-editorial btn-secondary" onClick={() => setDeleteTarget(null)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-editorial btn-primary"
                  style={{ background: 'var(--red)' }}
                  onClick={confirmDeleteProject}
                >
                  <Trash2 size={15} />
                  Delete Project
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
