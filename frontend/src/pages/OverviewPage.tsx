import React from 'react';
import {
  Sparkles,
  Clapperboard,
  Film,
  ArrowRight,
  Cpu,
  ShieldCheck,
} from 'lucide-react';
import { JobStatus, SystemHealth } from '../types';
import { VideoCard } from '../components/VideoCard';
import { useRouter } from '../router';

interface OverviewPageProps {
  health: SystemHealth;
  jobs: JobStatus[];
}

const PIPELINE_STAGES = [
  { step: '01', name: 'Ingest & Clean', tech: 'PyMuPDF / Sanitizer' },
  { step: '02', name: 'JSON Scripting', tech: 'Ollama Llama 3.1' },
  { step: '03', name: 'Neural Voice', tech: 'Edge-TTS / Piper' },
  { step: '04', name: 'Word Timestamps', tech: 'Faster-Whisper int8' },
  { step: '05', name: 'Avatar & Render', tech: 'Manim / Pillow' },
  { step: '06', name: 'AV Mux & Subtitles', tech: 'FFmpeg H.264' },
  { step: '07', name: 'QA Audit', tech: 'Hallucination Check' },
];

export const OverviewPage: React.FC<OverviewPageProps> = ({ health, jobs }) => {
  const { navigate } = useRouter();

  const completedJobs = jobs.filter((j) => j.status === 'completed');
  const totalScenes = completedJobs.reduce(
    (sum, j) => sum + (j.result?.quality_report?.total_scenes || 0),
    0
  );
  const avgSuccess =
    completedJobs.length > 0
      ? (
          completedJobs.reduce(
            (sum, j) => sum + (j.result?.quality_report?.overall_success_rate ?? 100),
            0
          ) / completedJobs.length
        ).toFixed(1)
      : '100.0';

  const recentJobs = jobs.slice(0, 3);

  return (
    <div>
      {/* Editorial Hero */}
      <section className="hero-banner">
        <div className="hero-eyebrow">
          <Sparkles size={13} />
          100% Local Autonomous Explainer Engine
        </div>
        <h1 className="hero-title">
          Turn Study Notes & Chapter PDFs into Animated Explainer Videos
        </h1>
        <p className="hero-subtitle">
          Choose an AI instructor avatar, synthesize voiceover & synchronized animations, and inspect automated quality audits — locally with zero paid API keys.
        </p>

        <div className="hero-cta-row">
          <button type="button" className="btn-gradient" onClick={() => navigate('/studio')}>
            <Clapperboard size={17} />
            Open Create Studio
            <ArrowRight size={16} />
          </button>
          <button type="button" className="btn-secondary" onClick={() => navigate('/library')}>
            <Film size={16} />
            Browse Video Vault ({completedJobs.length})
          </button>
          <button type="button" className="btn-secondary" onClick={() => navigate('/settings')}>
            <Cpu size={16} />
            Configure Engines
          </button>
        </div>
      </section>

      {/* Telemetry KPI Strip */}
      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Productions Rendered</span>
            <Film size={15} style={{ color: 'var(--accent-cyan)' }} />
          </div>
          <div className="kpi-value">{completedJobs.length}</div>
          <div className="kpi-sub">{jobs.length} total studio jobs recorded</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Scenes Synthesized</span>
            <Clapperboard size={15} style={{ color: 'var(--accent-indigo)' }} />
          </div>
          <div className="kpi-value">{totalScenes}</div>
          <div className="kpi-sub">Title, bullets, equation, graph & diagrams</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Render Reliability</span>
            <ShieldCheck size={15} style={{ color: 'var(--accent-emerald)' }} />
          </div>
          <div className="kpi-value" style={{ color: 'var(--accent-emerald)' }}>
            {avgSuccess}%
          </div>
          <div className="kpi-sub">Audio-video duration drift &lt; 0.1s</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Local LLM Engine</span>
            <Cpu size={15} style={{ color: health.ollama_running ? 'var(--accent-emerald)' : 'var(--accent-rose)' }} />
          </div>
          <div className="kpi-value" style={{ fontSize: '1.35rem', marginTop: '0.25rem' }}>
            {health.ollama_running ? 'Online' : 'Fallback'}
          </div>
          <div className="kpi-sub">
            {health.ollama_running ? 'Ollama daemon ready on :11434' : 'Using built-in script engine'}
          </div>
        </div>
      </section>

      {/* 7-Stage Pipeline Visualizer */}
      <section className="glass-card" style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>7-Stage Autonomous Production Pipeline</h2>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Every video moves through synchronized scripting, voice synthesis, animated presenter rendering, and hallucination auditing.
            </p>
          </div>
          <button type="button" className="btn-secondary" onClick={() => navigate('/analytics')}>
            Inspect Telemetry
          </button>
        </div>

        <div className="pipeline-strip">
          {PIPELINE_STAGES.map((stage) => (
            <div key={stage.step} className="pipeline-node">
              <div className="pipeline-node-num">STAGE {stage.step}</div>
              <div className="pipeline-node-title">{stage.name}</div>
              <div className="pipeline-node-tech">{stage.tech}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Productions */}
      <section>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <div>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>Recent Productions</h2>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Jump straight into the Cinema Player to inspect scenes, narration, and QA reports.
            </p>
          </div>
          {jobs.length > 0 && (
            <button type="button" className="btn-secondary" onClick={() => navigate('/library')}>
              View All ({jobs.length})
            </button>
          )}
        </div>

        {recentJobs.length === 0 ? (
          <div className="glass-card" style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
            <Film size={32} style={{ color: 'var(--accent-cyan)', marginBottom: '0.75rem' }} />
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: '0.35rem' }}>
              No Productions Yet
            </h3>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
              Launch Create Studio to turn your first topic or PDF into a narrated explainer video.
            </p>
            <button type="button" className="btn-gradient" onClick={() => navigate('/studio')}>
              Create Your First Video
            </button>
          </div>
        ) : (
          <div className="library-grid">
            {recentJobs.map((job) => (
              <VideoCard key={job.job_id} job={job} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
