import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Calendar,
  ExternalLink,
  FolderOpen,
  Github,
  Star
} from 'lucide-react';
import projectsData from '../data/projects.json';
import { formatDisplayDate } from '../lib/api';
import {
  PUBLIC_PROJECT_COLUMNS,
  normalizeSupabaseProject,
  sortProjectsLatest
} from '../lib/projects';
import { supabase } from '../lib/supabase';

export function ProjectsSection() {
  const [activeCategory, setActiveCategory] = useState('all');
  const [remoteProjects, setRemoteProjects] = useState(null);

  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;

    const loadProjects = async () => {
      const { data, error } = await supabase
        .from('projects')
        .select(PUBLIC_PROJECT_COLUMNS)
        .eq('published', true)
        .order('completion_date', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false });

      if (error || !active) return;
      if (Array.isArray(data) && data.length > 0) {
        setRemoteProjects(sortProjectsLatest(data.map(normalizeSupabaseProject)));
      } else {
        setRemoteProjects(null);
      }
    };

    loadProjects().catch(() => {});

    const channel = supabase
      .channel('public-projects-gallery')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'projects'
      }, () => {
        loadProjects().catch(() => {});
      })
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, []);

  const projects = useMemo(
    () =>
      remoteProjects && remoteProjects.length > 0
        ? remoteProjects
        : sortProjectsLatest(Array.isArray(projectsData) ? projectsData : []),
    [remoteProjects]
  );

  const featuredProjects = useMemo(
    () => projects.filter((p) => Boolean(p.featured)),
    [projects]
  );

  const categories = useMemo(() => {
    const set = new Set();
    projects.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [projects]);

  const filteredProjects = useMemo(() => {
    if (activeCategory === 'all') return projects;
    if (activeCategory === 'featured') return featuredProjects;
    return projects.filter((p) => p.category === activeCategory);
  }, [projects, featuredProjects, activeCategory]);

  return (
    <section id="projects" className="section-block">
      <div className="container">
        <div className="section-header-row">
          <div>
            <span className="kicker">
              <span className="kicker-dot" />
              Personal Projects &bull; Latest First
            </span>
            <h2 className="section-title">
              SELECTED <span className="serif-italic">works</span>
            </h2>
          </div>
          <span className="section-index-giant" aria-hidden="true">03</span>
        </div>

        {/* Category Filter Pills */}
        {projects.length > 0 && (
          <div className="works-filter-bar" role="tablist" aria-label="Filter projects by category">
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === 'all'}
              className={`filter-pill ${activeCategory === 'all' ? 'active' : ''}`}
              onClick={() => setActiveCategory('all')}
            >
              All ({projects.length})
            </button>
            {featuredProjects.length > 0 && (
              <button
                type="button"
                role="tab"
                aria-selected={activeCategory === 'featured'}
                className={`filter-pill filter-pill-red ${activeCategory === 'featured' ? 'active' : ''}`}
                onClick={() => setActiveCategory('featured')}
              >
                <Star size={12} />
                Featured ({featuredProjects.length})
              </button>
            )}
            {categories.map((cat) => (
              <button
                type="button"
                role="tab"
                key={cat}
                aria-selected={activeCategory === cat}
                className={`filter-pill ${activeCategory === cat ? 'active' : ''}`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {/* Featured Highlights Bar */}
        {activeCategory === 'all' && featuredProjects.length > 0 && (
          <div className="featured-strip-banner">
            <span className="kicker" style={{ color: '#fff' }}>
              <Star size={13} fill="#ef3333" color="#ef3333" />
              {featuredProjects.length} Featured {featuredProjects.length === 1 ? 'Project' : 'Projects'} Highlighted
            </span>
            <button
              type="button"
              className="featured-strip-link"
              onClick={() => setActiveCategory('featured')}
            >
              View Featured Only
              <ArrowUpRight size={13} />
            </button>
          </div>
        )}

        {/* Empty State */}
        {projects.length === 0 && (
          <div className="works-state-box">
            <FolderOpen size={26} />
            <div>
              <strong>No projects added yet</strong>
              {import.meta.env.DEV ? (
                <p>
                  Add projects locally via <code>/manage</code> while running <code>npm run ui:dev</code>, then commit and push to deploy.
                </p>
              ) : (
                <p>Project details will appear here once available.</p>
              )}
            </div>
          </div>
        )}

        {/* Dynamic Cards from projects.json */}
        {filteredProjects.length > 0 && (
          <div className="projects-stack">
            {filteredProjects.map((project, idx) => {
              const thumb =
                project.thumbnail ||
                (Array.isArray(project.screenshots) && project.screenshots[0]) ||
                '';
              const dateText = formatDisplayDate(project.completionDate);

              return (
                <motion.article
                  key={project.id || project.slug}
                  className={`project-card ${idx % 2 === 1 ? 'reverse' : ''}`}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.08 }}
                  transition={{ duration: 0.36 }}
                >
                  <Link
                    to={`/projects/${project.slug}`}
                    className="project-media"
                    aria-label={`View full details for ${project.title}`}
                  >
                    <div className="project-browser-bar">
                      <div className="browser-dots" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </div>
                      <span>{String(project.category || 'PROJECT').toUpperCase()}</span>
                    </div>

                    <div className="project-image-wrap">
                      <span className="project-index-overlay" aria-hidden="true">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {project.featured ? (
                        <span className="project-featured-badge">
                          <Star size={11} fill="currentColor" />
                          FEATURED
                        </span>
                      ) : null}
                      {thumb ? (
                        <img src={thumb} alt={project.title} loading="lazy" />
                      ) : (
                        <div className="project-no-image">
                          <FolderOpen size={34} />
                          <span>{project.title}</span>
                        </div>
                      )}
                    </div>
                  </Link>

                  <div className="project-content">
                    <div>
                      <div className="project-meta-top">
                        <span>{project.category || 'PROJECT'} · {project.status || 'Completed'}</span>
                        {dateText && (
                          <span className="project-meta-year">
                            <Calendar size={12} style={{ verticalAlign: '-2px', marginRight: '4px' }} />
                            {dateText}
                          </span>
                        )}
                      </div>

                      <Link to={`/projects/${project.slug}`} className="project-title-link">
                        <h3 className="project-title">{project.title}</h3>
                      </Link>
                      <p className="project-desc">{project.summary || project.description}</p>

                      <div className="project-tech-list">
                        {(project.technologies || []).map((t) => (
                          <span className="tech-tag" key={t}>
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="project-actions">
                      <Link
                        to={`/projects/${project.slug}`}
                        className="btn-editorial btn-primary"
                      >
                        View Details
                        <ArrowUpRight size={15} />
                      </Link>
                      {project.liveUrl && (
                        <a
                          href={project.liveUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-editorial btn-secondary"
                        >
                          <ExternalLink size={14} />
                          Live Demo
                        </a>
                      )}
                      {project.githubUrl && (
                        <a
                          href={project.githubUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-editorial btn-secondary"
                        >
                          <Github size={15} />
                          GitHub
                        </a>
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
