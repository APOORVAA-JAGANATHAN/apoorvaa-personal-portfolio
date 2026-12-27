import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Award, Calendar, Download, ExternalLink, FileBadge, FileText, X } from 'lucide-react';
import certificatesData from '../data/certificates.json';
import { formatDisplayDate } from '../lib/api';
import { CERTIFICATE_BUCKET, supabase } from '../lib/supabase';

export function CertificationsSection() {
  const [activeCategory, setActiveCategory] = useState('All');
  const [preview, setPreview] = useState(null);
  const [certs, setCerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const loadCertificates = async () => {
      if (!supabase) {
        if (import.meta.env.DEV) {
          setCerts(Array.isArray(certificatesData) ? certificatesData : []);
        } else {
          setError('The online certificate gallery is not configured yet.');
        }
        setLoading(false);
        return;
      }

      const { data, error: queryError } = await supabase
        .from('certificates')
        .select('id, title, issuer, category, completion_date, certificate_id, description, verification_url, storage_path, file_type, created_at')
        .eq('published', true)
        .order('completion_date', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false });
      if (queryError) throw queryError;

      const certificates = await Promise.all((data || []).map(async (certificate) => {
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
          completionDate: certificate.completion_date,
          certificateId: certificate.certificate_id,
          verificationUrl: certificate.verification_url,
          fileType: certificate.file_type,
          fileUrl: viewResponse.data.signedUrl,
          downloadUrl: downloadResponse.data.signedUrl
        };
      }));

      if (active) setCerts(certificates);
      return certificates;
    };

    loadCertificates()
      .catch((loadError) => {
        if (active) setError(loadError.message || 'Certificates could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const channel = supabase
      ? supabase
          .channel('public-certificate-gallery')
          .on('postgres_changes', {
            event: '*',
            schema: 'public',
            table: 'certificates'
          }, () => {
            loadCertificates().catch((loadError) => {
              if (active) setError(loadError.message || 'Certificate updates could not be loaded.');
            });
          })
          .subscribe()
      : null;

    return () => {
      active = false;
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  const categories = useMemo(
    () => ['All', ...new Set(certs.map((cert) => cert.category).filter(Boolean))],
    [certs]
  );
  const visibleCerts = certs.filter(
    (cert) => activeCategory === 'All' || cert.category === activeCategory
  );
  const isPdf = (cert) =>
    cert.fileType === 'application/pdf' || String(cert.fileUrl || '').toLowerCase().endsWith('.pdf');

  return (
    <section id="certifications" className="section-block">
      <div className="container">
        <div className="section-header-row">
          <div>
            <span className="kicker">
              <span className="kicker-dot" />
              Credentials &amp; Learning
            </span>
            <h2 className="section-title">
              CERTIFI<span className="serif-italic">cations</span>
            </h2>
          </div>
          <span className="section-index-giant" aria-hidden="true">05</span>
        </div>

        {loading ? (
        <div className="works-state-box"><FileBadge size={26} /><div><strong>Loading certificates</strong><p>Fetching the latest published credentials.</p></div></div>
        ) : error ? (
        <div className="works-state-box works-state-error" role="alert"><FileBadge size={26} /><div><strong>Certificate gallery unavailable</strong><p>{error}</p></div></div>
        ) : certs.length === 0 ? (
          <div className="works-state-box">
            <FileBadge size={26} />
            <div>
            <strong>Verified certifications will be listed here</strong>
            <p>Newly published certificates appear here as soon as they are uploaded.</p>
            </div>
          </div>
        ) : (
          <>
          <div className="works-filter-bar" role="group" aria-label="Filter certificates by category">
            {categories.map((category) => (
              <button
                type="button"
                className={`filter-pill ${activeCategory === category ? 'active' : ''}`}
                aria-pressed={activeCategory === category}
                key={category}
                onClick={() => setActiveCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>
          <div className="certs-grid">
            {visibleCerts.map((cert, idx) => (
              <motion.article
                key={cert.id || cert.title}
                className={`cert-card ${cert.fileUrl ? 'cert-card-with-file' : ''}`}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.42, delay: (idx % 3) * 0.06 }}
              >
                <div className="cert-head">
                  {cert.fileUrl && !isPdf(cert) ? (
                    <img className="cert-thumbnail" src={cert.fileUrl} alt={`${cert.title} certificate`} loading="lazy" />
                  ) : (
                    <span className="cert-icon-wrap" aria-hidden="true">
                      {isPdf(cert) ? <FileText size={20} /> : <Award size={20} />}
                    </span>
                  )}
                  <span className="tech-tag">{cert.category || 'Credential'}</span>
                </div>

                <div>
                  <h3 className="cert-title">{cert.title}</h3>
                  <div className="cert-issuer">{cert.issuer}</div>
                  {cert.description && <p className="cert-desc">{cert.description}</p>}
                </div>

                <div className="cert-foot">
                  <span className="cert-date">
                    {(cert.completionDate || cert.issueDate) ? (
                      <>
                        <Calendar size={12} />
                        {formatDisplayDate(cert.completionDate || cert.issueDate)}
                      </>
                    ) : (
                      'Verified Credential'
                    )}
                  </span>
                  {cert.verificationUrl && (
                    <a
                      href={cert.verificationUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="copy-mini-btn"
                    >
                      Verify
                      <ExternalLink size={11} />
                    </a>
                  )}
                  {cert.fileUrl && (
                    <div className="certificate-public-actions">
                      <button type="button" className="copy-mini-btn" onClick={() => setPreview(cert)}>
                        View <ExternalLink size={11} />
                      </button>
                      <a className="copy-mini-btn" href={cert.downloadUrl || cert.fileUrl} download>
                        Download <Download size={11} />
                      </a>
                    </div>
                  )}
                </div>
              </motion.article>
            ))}
          </div>
          </>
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
              <a className="btn-editorial btn-primary" href={preview.downloadUrl || preview.fileUrl} download><Download size={14} /> Download</a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
