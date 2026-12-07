import React from 'react';
import { BarChart3, CheckCircle2, Clock, Layers, ShieldCheck, ExternalLink } from 'lucide-react';
import { JobStatus } from '../types';
import { useRouter } from '../router';

interface AnalyticsPageProps {
  jobs: JobStatus[];
}

export const AnalyticsPage: React.FC<AnalyticsPageProps> = ({ jobs }) => {
  const { navigate } = useRouter();
  const completed = jobs.filter((j) => j.status === 'completed');
  const failed = jobs.filter((j) => j.status === 'failed');

  const allScenes = completed.flatMap((j) => j.result?.quality_report?.scenes || []);
  const typeCounts: Record<string, number> = { title: 0, bullets: 0, equation: 0, graph: 0, diagram: 0 };
  for (const s of allScenes) {
    typeCounts[s.visual_type] = (typeCounts[s.visual_type] || 0) + 1;
  }
  const maxTypeCount = Math.max(1, ...Object.values(typeCounts));

  const avgRenderSecs =
    completed.filter((j) => (j.result?.duration_seconds || 0) > 0).length > 0
      ? (
          completed.reduce((acc, j) => acc + (j.result?.duration_seconds || 0), 0) /
          completed.filter((j) => (j.result?.duration_seconds || 0) > 0).length
        ).toFixed(1)
      : '0.0';

  const fallbackCount = allScenes.filter((s) => s.used_fallback).length;

  return (
    <div>
      <div style={{ marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
          Quality & Telemetry Analytics
        </h1>
        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
          Aggregate render performance, visual template distribution, and hallucination audit logs across all studio runs.
        </p>
      </div>

      {/* Summary KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Completed Runs</span>
            <CheckCircle2 size={15} style={{ color: 'var(--accent-emerald)' }} />
          </div>
          <div className="kpi-value" style={{ color: 'var(--accent-emerald)' }}>{completed.length}</div>
          <div className="kpi-sub">{failed.length} failed runs recorded</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Total Scenes Audited</span>
            <Layers size={15} style={{ color: 'var(--accent-cyan)' }} />
          </div>
          <div className="kpi-value">{allScenes.length}</div>
          <div className="kpi-sub">{fallbackCount} via resilient fallback renderer</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Avg Pipeline Time</span>
            <Clock size={15} style={{ color: 'var(--accent-indigo)' }} />
          </div>
          <div className="kpi-value">{avgRenderSecs}s</div>
          <div className="kpi-sub">End-to-end TTS + Whisper + Render</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Hallucination Flags</span>
            <ShieldCheck size={15} style={{ color: 'var(--accent-amber)' }} />
          </div>
          <div className="kpi-value">
            {completed.filter((j) => j.result?.quality_report?.hallucination_detected).length}
          </div>
          <div className="kpi-sub">Audited against source study notes</div>
        </div>
      </div>

      {/* Visual Template Distribution */}
      <div className="glass-card" style={{ marginBottom: '1.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '1rem' }}>
          <BarChart3 size={18} style={{ color: 'var(--accent-cyan)' }} />
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Scene Visual Template Distribution</h2>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {Object.entries(typeCounts).map(([type, count]) => {
            const pct = Math.round((count / maxTypeCount) * 100);
            return (
              <div key={type} style={{ display: 'grid', gridTemplateColumns: '110px 1fr 48px', gap: '1rem', alignItems: 'center' }}>
                <span className={`badge-tag ${type}`} style={{ justifyContent: 'center' }}>{type}</span>
                <div style={{ height: '10px', background: 'rgba(30, 41, 59, 0.9)', borderRadius: '9999px', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${pct}%`,
                      height: '100%',
                      background: 'linear-gradient(90deg, var(--accent-cyan), var(--accent-indigo))',
                      borderRadius: '9999px',
                    }}
                  />
                </div>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', textAlign: 'right', color: 'var(--text-secondary)' }}>
                  {count}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Audit History Table */}
      <div className="glass-card">
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1rem' }}>Production Audit History</h2>
        {jobs.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>No pipeline runs recorded yet.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="scene-table">
              <thead>
                <tr>
                  <th>Topic</th>
                  <th>Status</th>
                  <th>Scenes</th>
                  <th>Success</th>
                  <th>Sync Drift</th>
                  <th>Audit</th>
                  <th>Inspect</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => {
                  const qr = job.result?.quality_report;
                  return (
                    <tr key={job.job_id}>
                      <td style={{ fontWeight: 600 }}>{job.topic}</td>
                      <td>
                        <span className={`badge-tag ${job.status}`}>{job.status}</span>
                      </td>
                      <td>{qr?.total_scenes ?? '-'}</td>
                      <td>{qr ? `${qr.overall_success_rate}%` : '-'}</td>
                      <td>{qr ? `${qr.avg_duration_mismatch}s` : '-'}</td>
                      <td>
                        {qr ? (
                          qr.hallucination_detected ? (
                            <span style={{ color: 'var(--accent-rose)' }}>Flagged</span>
                          ) : (
                            <span style={{ color: 'var(--accent-emerald)' }}>Clean</span>
                          )
                        ) : (
                          '-'
                        )}
                      </td>
                      <td>
                        {job.status === 'completed' ? (
                          <button
                            type="button"
                            className="pill-btn"
                            onClick={() => navigate(`/watch/${encodeURIComponent(job.job_id)}`)}
                          >
                            <ExternalLink size={12} /> Open
                          </button>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
