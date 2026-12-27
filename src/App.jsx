import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { MarqueePortraitBand } from './components/MarqueePortraitBand';
import { AboutSection } from './components/AboutSection';
import { SkillsSection } from './components/SkillsSection';
import { ProjectsSection } from './components/ProjectsSection';
import { JourneySection } from './components/JourneySection';
import { CertificationsSection } from './components/CertificationsSection';
import { ContactSection } from './components/ContactSection';
import { Footer } from './components/Footer';
import { ProjectDetailPage } from './pages/ProjectDetailPage';

// Dev-only local project manager: completely excluded from production Vercel builds!
const LocalProjectManager = import.meta.env.DEV
  ? lazy(() => import('./pages/LocalProjectManager'))
  : null;
const OnlineCertificateManager = lazy(() => import('./pages/OnlineCertificateManager'));

function PortfolioHome() {
  const { hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.querySelector(hash);
      if (target) {
        setTimeout(() => target.scrollIntoView({ behavior: 'smooth' }), 60);
      }
    }
  }, [hash]);

  return (
    <div className="graph-paper" style={{ minHeight: '100vh', position: 'relative' }}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div className="paper-grain" aria-hidden="true" />

      <Header />

      <main id="main-content">
        <HeroSection />
        <MarqueePortraitBand />
        <AboutSection />
        <SkillsSection />
        <ProjectsSection />
        <JourneySection />
        <CertificationsSection />
        <ContactSection />
      </main>

      <Footer />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<PortfolioHome />} />
        <Route path="/projects/:slug" element={<ProjectDetailPage />} />
        <Route
          path="/admin"
          element={
            <Suspense fallback={<div style={{ padding: '3rem', textAlign: 'center' }}>Loading certificate manager...</div>}>
              <OnlineCertificateManager />
            </Suspense>
          }
        />
        {import.meta.env.DEV && LocalProjectManager && (
          <Route
            path="/manage"
            element={
              <Suspense fallback={<div style={{ padding: '3rem', textAlign: 'center' }}>Loading local manager...</div>}>
                <LocalProjectManager />
              </Suspense>
            }
          />
        )}
        <Route path="*" element={<PortfolioHome />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
