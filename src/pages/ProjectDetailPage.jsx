import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FolderOpen,
  Github,
  Star,
  X
} from 'lucide-react';
import projectsData from '../data/projects.json';
import { formatDisplayDate } from '../lib/api';
import { PUBLIC_PROJECT_COLUMNS, normalizeSupabaseProject } from '../lib/projects';
import { supabase } from '../lib/supabase';
import { Header } from '../components/Header';
import { Footer } from '../components/Footer';

export function ProjectDetailPage() {
  const { slug } = useParams();
  const [lightboxUrl, setLightboxUrl] = useState('');
  const staticMatch = (Array.isArray(projectsData) ? projectsData : []).find(
    (p) => p.slug === slug || p.id === slug
  );
  const [remoteProject, setRemoteProject] = useState(null);
  const [loadingRemote, setLoadingRemote] = useState(Boolean(supabase && !staticMatch));

  useEffect(() => {
    if (!supabase || !slug) {
      setLoadingRemote(false);
      return undefined;
    }
    let active = true;
    setLoadingRemote(!staticMatch);

    supabase
      .from('projects')
      .select(PUBLIC_PROJECT_COLUMNS)
      .eq('slug', slug)
      .eq('published', true)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (!error && data) {
          setRemoteProject(normalizeSupabaseProject(data));
        } else if (!staticMatch) {
          setRemoteProject(null);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingRemote(false);
      });

    return () => {
      active = false;
    };
  }, [slug, Boolean(staticMatch)]);

  const project = remoteProject || staticMatch;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [slug]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setLightboxUrl('');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const gallery = [];
  if (project) {
    if (project.thumbnail) gallery.push(project.thumbnail);
    for (const s of project.screenshots || []) {
      if (s && !gallery.includes(s)) gallery.push(s);
    }
  }

  return (
    <div className="graph-paper" style={{ minHeight: '100vh', position: 'relative' }}>
      <div className="paper-grain" aria-hidden="true" />
      <Header />

      <main className="section-block" style={{ paddingTop: '2.5rem', minHeight: '72vh' }}>
        <div className="container">
          <div style={{ marginBottom: '1.8rem' }}>
            <Link to="/#projects" className="btn-editorial btn-secondary" style={{ padding: '0.6rem 1.05rem' }}>
              <ArrowLeft size={15} />
              Back to Selected Works
            </Link>
          </div>

          {loadingRemote && !project ? (
            <div className="works-state-box">
              <FolderOpen size={24} />
              <div>
                <strong>Loading project...</strong>
                <p>Fetching project details.</p>
              </div>
            </div>
          ) : !project ? (
            <div className="works-state-box works-state-error" role="alert">
              <AlertCircle size={24} />
              <div>
                <strong>Project not found</strong>
                <p>No project matching &ldquo;{slug}&rdquo; exists in projects.json.</p>
              </div>
            </div>
          ) : (
            <article className="project-detail-shell">
              <header className="project-detail-header">
                <div className="project-detail-badges">
                  <span className="tech-tag tech-tag-dark">
                    {project.category || 'PROJECT'}
                  </span>
                  <span className="tech-tag">{project.status || 'Completed'}</span>
                  {project.featured ? (
                    <span className="tech-tag" style={{ background: 'var(--red)', color: '#fff', borderColor: 'var(--red)' }}>
                      <Star size={11} fill="currentColor" />
                      Featured
                    </span>
                  ) : null}
                  {project.completionDate && (
                    <span className="tech-tag">
                      <Calendar size={12} />
                      {formatDisplayDate(project.completionDate)}
                    </span>
                  )}
                </div>

                <h1 className="section-title" style={{ marginTop: '0.85rem' }}>
                  {project.title}
                </h1>
                {project.summary && (
                  <p className="hero-intro-text" style={{ maxWidth: '780px', marginTop: '0.9rem' }}>
                    {project.summary}
                  </p>
                )}

                {(project.liveUrl || project.githubUrl) && (
                  <div className="project-actions" style={{ borderTop: 'none', paddingTop: '1.25rem' }}>
                    {project.liveUrl && (
                      <a href={project.liveUrl} target="_blank" rel="noreferrer" className="btn-editorial btn-primary">
                        <ExternalLink size={15} />
                        Open Live Demo
                      </a>
                    )}
                    {project.githubUrl && (
                      <a href={project.githubUrl} target="_blank" rel="noreferrer" className="btn-editorial btn-secondary">
                        <Github size={15} />
                        View Repository
                      </a>
                    )}
                  </div>
                )}
              </header>

              {gallery.length > 0 ? (
                <button
                  type="button"
                  className="detail-hero-media"
                  onClick={() => setLightboxUrl(gallery[0])}
                  aria-label="Open full-size preview"
                >
                  <img src={gallery[0]} alt={project.title} />
                </button>
              ) : (
                <div className="works-state-box" style={{ margin: '1.6rem 0' }}>
                  <FolderOpen size={24} />
                  <span>No screenshot uploaded for this project yet.</span>
                </div>
              )}

              <div className="detail-content-grid">
                <div>
                  <h2 className="detail-subheading">OVERVIEW &amp; DESCRIPTION //</h2>
                  <div className="detail-prose">
                    {String(project.description || project.summary || '')
                      .split(/\n\s*\n/)
                      .filter(Boolean)
                      .map((p, i) => (
                        <p key={i}>{p}</p>
                      ))}
                  </div>

                  {Array.isArray(project.highlights) && project.highlights.length > 0 && (
                    <>
                      <h2 className="detail-subheading" style={{ marginTop: '2rem' }}>KEY HIGHLIGHTS //</h2>
                      <ul className="modal-highlights">
                        {project.highlights.map((item, idx) => (
                          <li key={idx}>
                            <CheckCircle2 size={17} />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>

                <aside className="detail-sidebar-card">
                  <div className="detail-subheading">TECHNOLOGIES USED //</div>
                  <div className="project-tech-list" style={{ marginTop: '0.7rem' }}>
                    {(project.technologies || []).map((tech) => (
                      <span className="tech-tag tech-tag-dark" key={tech}>
                        {tech}
                      </span>
                    ))}
                  </div>

                  <div className="detail-meta-list">
                    <div>
                      <span>Category</span>
                      <strong>{project.category || 'Project'}</strong>
                    </div>
                    <div>
                      <span>Status</span>
                      <strong>{project.status || 'Completed'}</strong>
                    </div>
                    {project.completionDate && (
                      <div>
                        <span>Completed</span>
                        <strong>{formatDisplayDate(project.completionDate)}</strong>
                      </div>
                    )}
                    <div>
                      <span>Featured</span>
                      <strong>{project.featured ? 'Yes' : 'Standard'}</strong>
                    </div>
                  </div>
                </aside>
              </div>

              {gallery.length > 1 && (
                <section style={{ marginTop: '2.8rem' }}>
                  <h2 className="detail-subheading">SCREENSHOT GALLERY // ({gallery.length})</h2>
                  <div className="detail-gallery-grid">
                    {gallery.map((url, idx) => (
                      <button
                        type="button"
                        key={`${url}-${idx}`}
                        className="detail-gallery-item"
                        onClick={() => setLightboxUrl(url)}
                      >
                        <img src={url} alt={`${project.title} screenshot ${idx + 1}`} loading="lazy" />
                        <span>Screenshot {idx + 1}</span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </article>
          )}
        </div>
      </main>

      {lightboxUrl && (
        <div
          className="modal-backdrop"
          onClick={() => setLightboxUrl('')}
          role="dialog"
          aria-modal="true"
          aria-label="Full-size screenshot preview"
        >
          <div className="lightbox-frame" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="modal-close-btn lightbox-close"
              onClick={() => setLightboxUrl('')}
              aria-label="Close preview"
            >
              <X size={20} />
            </button>
            <img src={lightboxUrl} alt="Full project preview" />
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
