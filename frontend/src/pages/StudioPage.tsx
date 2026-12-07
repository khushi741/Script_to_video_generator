import React from 'react';
import {
  Play,
  Film,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Clock,
  FileCode2,
} from 'lucide-react';
import { InputSection } from '../components/InputSection';
import { ProgressTracker } from '../components/ProgressTracker';
import { GenerateRequest, JobResult, JobStatus } from '../types';
import { useRouter } from '../router';

interface StudioPageProps {
  onGenerate: (req: GenerateRequest) => void;
  isGenerating: boolean;
  jobStatus: JobStatus | null;
  result: JobResult | null;
  errorBanner: string | null;
  onDismissError: () => void;
}

export const StudioPage: React.FC<StudioPageProps> = ({
  onGenerate,
  isGenerating,
  jobStatus,
  result,
  errorBanner,
  onDismissError,
}) => {
  const { navigate } = useRouter();
  const watchId = result ? (result.job_id || result.session_id) : null;

  return (
    <div>
      <div style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
            Create Explainer Studio
          </h1>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Author from raw lecture notes or upload a PDF chapter to synthesize narration, subtitles, and animations.
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={() => navigate('/library')}>
          <Film size={15} /> Open Video Library
        </button>
      </div>

      {errorBanner && (
        <div
          style={{
            backgroundColor: 'rgba(244, 63, 94, 0.14)',
            border: '1px solid var(--accent-rose)',
            borderRadius: 'var(--radius-md)',
            padding: '1rem 1.25rem',
            marginBottom: '1.5rem',
            color: '#FECDD3',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
          }}
        >
          <div>
            <strong>Pipeline Error: </strong>
            {errorBanner}
          </div>
          <button
            type="button"
            onClick={onDismissError}
            style={{ background: 'transparent', border: 'none', color: '#FECDD3', cursor: 'pointer', fontWeight: 700 }}
          >
            ✕
          </button>
        </div>
      )}

      <div className="studio-grid">
        <section>
          <InputSection onGenerate={onGenerate} isGenerating={isGenerating} />
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {isGenerating && jobStatus && <ProgressTracker status={jobStatus} />}

          {!isGenerating && result && watchId && (
            <div className="glass-card" style={{ borderColor: 'rgba(16, 185, 129, 0.4)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.75rem' }}>
                <CheckCircle2 size={22} style={{ color: 'var(--accent-emerald)' }} />
                <div>
                  <div style={{ fontSize: '1.08rem', fontWeight: 800 }}>Production Ready!</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{result.topic}</div>
                </div>
              </div>

              <div className="metrics-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginTop: '1rem' }}>
                <div className="metric-box">
                  <div className="metric-val" style={{ fontSize: '1.25rem' }}>
                    {result.quality_report?.total_scenes ?? '-'}
                  </div>
                  <div className="metric-lbl">Scenes</div>
                </div>
                <div className="metric-box">
                  <div className="metric-val" style={{ fontSize: '1.25rem', color: 'var(--accent-emerald)' }}>
                    {result.quality_report?.overall_success_rate ?? 100}%
                  </div>
                  <div className="metric-lbl">Success</div>
                </div>
                <div className="metric-box">
                  <div className="metric-val" style={{ fontSize: '1.25rem' }}>
                    {result.duration_seconds}s
                  </div>
                  <div className="metric-lbl">Render Time</div>
                </div>
              </div>

              <button
                type="button"
                className="btn-gradient"
                style={{ width: '100%' }}
                onClick={() => navigate(`/watch/${encodeURIComponent(watchId)}`)}
              >
                <Play size={16} />
                Open in Cinema Player & Inspector
                <ArrowRight size={16} />
              </button>
            </div>
          )}

          {!isGenerating && !result && (
            <div className="glass-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '1rem' }}>
                <div
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '12px',
                    background: 'rgba(56, 189, 248, 0.14)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--accent-cyan)',
                  }}
                >
                  <Sparkles size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.08rem', fontWeight: 700 }}>Live Production Console</h3>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    Real-time telemetry & scene stage progress appear here during rendering.
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '1.25rem' }}>
                <div className="engine-mini-row" style={{ padding: '0.75rem 0.9rem' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                    <FileCode2 size={15} style={{ color: 'var(--accent-cyan)' }} />
                    <span>Visual Scene Templates</span>
                  </span>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                    Title · Bullets · Equation · Graph · Diagram
                  </span>
                </div>

                <div className="engine-mini-row" style={{ padding: '0.75rem 0.9rem' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                    <Clock size={15} style={{ color: 'var(--accent-amber)' }} />
                    <span>Synchronized Timing</span>
                  </span>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                    Faster-Whisper int8 word timestamps
                  </span>
                </div>

                <div className="engine-mini-row" style={{ padding: '0.75rem 0.9rem' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                    <CheckCircle2 size={15} style={{ color: 'var(--accent-emerald)' }} />
                    <span>Zero-Crash Visual Fallback</span>
                  </span>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                    Manim CE + Pillow/FFmpeg engine
                  </span>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
