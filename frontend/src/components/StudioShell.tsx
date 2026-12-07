import React from 'react';
import {
  LayoutDashboard,
  Clapperboard,
  Film,
  BarChart3,
  Settings,
  Plus,
  Cpu,
  Sparkles,
  ChevronRight,
} from 'lucide-react';
import { SystemHealth } from '../types';
import { useRouter } from '../router';

interface StudioShellProps {
  health: SystemHealth;
  totalJobs: number;
  activeRenderCount: number;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { id: 'overview', path: '/', label: 'Overview', icon: LayoutDashboard },
  { id: 'studio', path: '/studio', label: 'Create Studio', icon: Clapperboard },
  { id: 'library', path: '/library', label: 'Video Library', icon: Film },
  { id: 'analytics', path: '/analytics', label: 'Quality & Audits', icon: BarChart3 },
  { id: 'settings', path: '/settings', label: 'Engine Settings', icon: Settings },
] as const;

const PAGE_LABELS: Record<string, string> = {
  overview: 'Studio Overview',
  studio: 'Create Explainer Studio',
  library: 'Video Library & Vault',
  watch: 'Cinema Player & Inspector',
  analytics: 'Quality & Telemetry',
  settings: 'Engine & System Settings',
};

export const StudioShell: React.FC<StudioShellProps> = ({
  health,
  totalJobs,
  activeRenderCount,
  children,
}) => {
  const { route, navigate } = useRouter();

  return (
    <div className="studio-shell">
      {/* Persistent Desktop Sidebar */}
      <aside className="studio-sidebar">
        <div className="brand-lockup" onClick={() => navigate('/')}>
          <div className="brand-icon">
            <Sparkles size={20} />
          </div>
          <div>
            <div className="brand-name">Lumiere Studio</div>
            <div className="brand-tag">AI Video Engine</div>
          </div>
        </div>

        <div className="nav-section-label">Workspace</div>
        <nav className="nav-list">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              route.page === item.id || (item.id === 'library' && route.page === 'watch');
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={() => navigate(item.path)}
              >
                <span className="nav-item-left">
                  <Icon size={17} />
                  <span>{item.label}</span>
                </span>
                {item.id === 'library' && totalJobs > 0 && (
                  <span className="nav-badge">{totalJobs}</span>
                )}
                {item.id === 'studio' && activeRenderCount > 0 && (
                  <span className="nav-badge live">LIVE</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="nav-section-label" style={{ padding: 0, marginBottom: '0.1rem' }}>
            Local Engines
          </div>
          <div className="engine-mini-row">
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: 'var(--text-secondary)' }}>
              <Cpu size={13} /> Ollama LLM
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700, color: health.ollama_running ? 'var(--accent-emerald)' : 'var(--accent-rose)' }}>
              <span className={`status-dot ${health.ollama_running ? 'online' : 'offline'}`} />
              {health.ollama_running ? 'Online' : 'Offline'}
            </span>
          </div>
          <div className="engine-mini-row">
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: 'var(--text-secondary)' }}>
              <Film size={13} /> FFmpeg
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700, color: health.ffmpeg_installed ? 'var(--accent-emerald)' : 'var(--accent-rose)' }}>
              <span className={`status-dot ${health.ffmpeg_installed ? 'online' : 'offline'}`} />
              {health.ffmpeg_installed ? 'Ready' : 'Missing'}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="studio-main-wrap">
        <header className="studio-topbar">
          <div className="topbar-breadcrumb">
            <span className="topbar-crumb-root" onClick={() => navigate('/')}>
              Lumiere Studio
            </span>
            <ChevronRight size={14} style={{ color: 'var(--text-muted)' }} />
            <span className="topbar-crumb-current">{PAGE_LABELS[route.page] || 'Workspace'}</span>
          </div>

          <div className="topbar-actions">
            <div className="status-pill">
              <span className={`status-dot ${health.ollama_running ? 'online' : 'offline'}`} />
              <span>{health.ollama_running ? 'Ollama Active' : 'Ollama Offline'}</span>
            </div>
            <div className="status-pill">
              <span className={`status-dot ${health.ffmpeg_installed ? 'online' : 'offline'}`} />
              <span>{health.ffmpeg_installed ? 'FFmpeg Ready' : 'FFmpeg Missing'}</span>
            </div>
            {route.page !== 'studio' && (
              <button
                type="button"
                className="btn-gradient"
                onClick={() => navigate('/studio')}
              >
                <Plus size={16} />
                New Video
              </button>
            )}
          </div>
        </header>

        {/* Mobile Nav Strip */}
        <div className="mobile-nav-bar">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = route.page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`pill-btn ${isActive ? 'active' : ''}`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  whiteSpace: 'nowrap',
                  borderColor: isActive ? 'var(--accent-cyan)' : undefined,
                  color: isActive ? '#fff' : undefined,
                }}
                onClick={() => navigate(item.path)}
              >
                <Icon size={13} />
                {item.label}
              </button>
            );
          })}
        </div>

        <main className="page-viewport">{children}</main>
      </div>
    </div>
  );
};
