import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Download,
  FileText,
  BarChart3,
  CheckCircle2,
  AlertTriangle,
  Film,
  Sparkles,
} from 'lucide-react';
import { JobStatus, VideoScriptData } from '../types';
import { fetchJobStatus, fetchScriptData, getAvatarImageUrl, getVideoDownloadUrl, getVideoThumbnailUrl } from '../api';
import { useRouter } from '../router';

interface WatchPageProps {
  id: string;
  jobs: JobStatus[];
}

export const WatchPage: React.FC<WatchPageProps> = ({ id, jobs }) => {
  const { navigate } = useRouter();
  const [job, setJob] = useState<JobStatus | null>(() => jobs.find((j) => j.job_id === id || j.result?.session_id === id) || null);
  const [script, setScript] = useState<VideoScriptData | null>(null);
  const [activeTab, setActiveTab] = useState<'storyboard' | 'audit'>('storyboard');

  useEffect(() => {
    const match = jobs.find((j) => j.job_id === id || j.result?.session_id === id);
    if (match) {
      setJob(match);
    } else {
      fetchJobStatus(id).then(setJob).catch(() => {});
    }

    fetchScriptData(id).then(setScript).catch(() => setScript(null));
  }, [id, jobs]);

  const mediaId = job?.result?.session_id || id;
  const videoUrl = getVideoDownloadUrl(mediaId);
  const thumbnailUrl = getVideoThumbnailUrl(mediaId);
  const avatarId = job?.result?.avatar_id || 'aria';
  const avatarLabel = ({ aria: 'Dr. Aria', atlas: 'Prof. Atlas', nova: 'Prof. Nova' } as Record<string, string>)[avatarId] || 'Dr. Aria';
  const report = job?.result?.quality_report;
  const topic = job?.topic || script?.topic || 'Explainer Production';

  return (
    <div>
      {/* Back & Action Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.35rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
          <button type="button" className="btn-secondary" onClick={() => navigate('/library')}>
            <ArrowLeft size={15} /> Library
          </button>
          <div>
            <h1 style={{ fontSize: '1.45rem', fontWeight: 800, letterSpacing: '-0.02em' }}>{topic}</h1>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
              Session: {job?.result?.session_id || id}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div className="status-pill" style={{ padding: '0.3rem 0.75rem 0.3rem 0.35rem' }}>
            <img
              src={getAvatarImageUrl(avatarId)}
              alt={avatarLabel}
              style={{ width: '26px', height: '26px', borderRadius: '50%', objectFit: 'cover' }}
            />
            <span>Taught by {avatarLabel}</span>
          </div>
          <a
            href={videoUrl}
            download={`${topic.slice(0, 32)}.mp4`}
            className="btn-gradient"
          >
            <Download size={15} /> Download Explainer MP4
          </a>
        </div>
      </div>

      {/* Theater Cinema Player */}
      <div className="glass-card" style={{ padding: '1.25rem', marginBottom: '1.75rem' }}>
        <div className="video-wrapper">
          <video className="video-element" controls poster={thumbnailUrl} src={videoUrl}>
            Your browser does not support the video tag.
          </video>
        </div>

        {report && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '1rem', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
              <span className="status-pill">
                <Film size={13} style={{ color: 'var(--accent-cyan)' }} />
                {report.total_scenes} Scenes
              </span>
              <span className="status-pill">
                <CheckCircle2 size={13} style={{ color: 'var(--accent-emerald)' }} />
                {report.overall_success_rate}% Render Success
              </span>
              <span className="status-pill">
                Avg Sync Drift: {report.avg_duration_mismatch}s
              </span>
              <span className="status-pill">
                Language: {report.language === 'hi' ? 'Hindi' : 'English'}
              </span>
            </div>
            <span style={{ fontSize: '0.78rem', color: report.hallucination_detected ? '#FDA4AF' : 'var(--accent-emerald)', fontWeight: 700 }}>
              {report.hallucination_detected ? '⚠ Review Audit Claims' : '✓ Factual Audit Clean'}
            </span>
          </div>
        )}
      </div>

      {/* Inspector Tabs */}
      <div className="tab-switcher" style={{ maxWidth: '460px' }}>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'storyboard' ? 'active' : ''}`}
          onClick={() => setActiveTab('storyboard')}
        >
          <FileText size={15} />
          Storyboard & Script ({script?.scenes?.length ?? report?.total_scenes ?? 0})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'audit' ? 'active' : ''}`}
          onClick={() => setActiveTab('audit')}
        >
          <BarChart3 size={15} />
          Quality & Audit Report
        </button>
      </div>

      {/* Storyboard Tab */}
      {activeTab === 'storyboard' && (
        <section className="glass-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '0.35rem' }}>
            <Sparkles size={17} style={{ color: 'var(--accent-cyan)' }} />
            <h2 style={{ fontSize: '1.12rem', fontWeight: 700 }}>Generated Scene Storyboard</h2>
          </div>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Structured JSON script, spoken narration, and visual payload rendered for each scene.
          </p>

          {!script || !script.scenes?.length ? (
            <div style={{ padding: '2rem 0', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Script JSON metadata is unavailable for this video.
            </div>
          ) : (
            <div className="storyboard-grid">
              {script.scenes.map((scene) => (
                <div key={scene.scene_id} className="scene-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      SCENE {String(scene.scene_id).padStart(2, '0')}
                    </span>
                    <span className={`badge-tag ${scene.visual_type}`}>{scene.visual_type}</span>
                  </div>
                  <h3 style={{ fontSize: '0.98rem', fontWeight: 700, marginBottom: '0.5rem' }}>{scene.title}</h3>
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.55, marginBottom: '0.75rem' }}>
                    "{scene.narration}"
                  </p>
                  <pre
                    style={{
                      fontSize: '0.72rem',
                      fontFamily: 'var(--font-mono)',
                      color: 'var(--text-muted)',
                      background: 'rgba(5, 8, 17, 0.7)',
                      padding: '0.65rem',
                      borderRadius: '8px',
                      overflowX: 'auto',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    {JSON.stringify(scene.visual_data, null, 2)}
                  </pre>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Quality & Audit Tab */}
      {activeTab === 'audit' && (
        <section className="glass-card">
          <h2 style={{ fontSize: '1.12rem', fontWeight: 700, marginBottom: '1rem' }}>
            Pipeline Quality & Hallucination Audit
          </h2>

          {!report ? (
            <div style={{ padding: '1.5rem 0', color: 'var(--text-muted)' }}>
              Quality audit report not available for this job.
            </div>
          ) : (
            <>
              <div className="metrics-grid">
                <div className="metric-box">
                  <div className="metric-val" style={{ color: 'var(--accent-emerald)' }}>
                    {report.overall_success_rate}%
                  </div>
                  <div className="metric-lbl">Success Rate</div>
                </div>
                <div className="metric-box">
                  <div className="metric-val">{report.total_scenes}</div>
                  <div className="metric-lbl">Total Scenes</div>
                </div>
                <div className="metric-box">
                  <div className="metric-val">{report.avg_duration_mismatch}s</div>
                  <div className="metric-lbl">Avg Sync Drift</div>
                </div>
                <div className="metric-box">
                  <div
                    className="metric-val"
                    style={{ color: report.hallucination_detected ? 'var(--accent-rose)' : 'var(--accent-emerald)' }}
                  >
                    {report.hallucination_detected ? 'FLAGGED' : 'CLEAN'}
                  </div>
                  <div className="metric-lbl">Hallucination Audit</div>
                </div>
              </div>

              {report.hallucination_detected && report.unsupported_claims.length > 0 && (
                <div
                  style={{
                    background: 'rgba(244, 63, 94, 0.1)',
                    border: '1px solid rgba(244, 63, 94, 0.3)',
                    borderRadius: '10px',
                    padding: '1rem',
                    marginBottom: '1.25rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#FDA4AF', fontWeight: 700, marginBottom: '0.4rem' }}>
                    <AlertTriangle size={16} /> Unsupported Claims Detected
                  </div>
                  <ul style={{ paddingLeft: '1.25rem', fontSize: '0.84rem', color: '#FECDD3' }}>
                    {report.unsupported_claims.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div style={{ overflowX: 'auto' }}>
                <table className="scene-table">
                  <thead>
                    <tr>
                      <th>Scene</th>
                      <th>Visual Type</th>
                      <th>Audio</th>
                      <th>Video</th>
                      <th>Drift</th>
                      <th>Renderer</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.scenes.map((sc) => (
                      <tr key={sc.scene_id}>
                        <td style={{ fontWeight: 700, fontFamily: 'var(--font-mono)' }}>#{sc.scene_id}</td>
                        <td>
                          <span className={`badge-tag ${sc.visual_type}`}>{sc.visual_type}</span>
                        </td>
                        <td>{sc.audio_duration}s</td>
                        <td>{sc.video_duration}s</td>
                        <td>{sc.duration_mismatch}s</td>
                        <td style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                          {sc.used_fallback ? 'Fallback Renderer' : 'Manim CE'}
                        </td>
                        <td>
                          {sc.render_success ? (
                            <span style={{ color: 'var(--accent-emerald)', fontWeight: 700 }}>✓ Pass</span>
                          ) : (
                            <span style={{ color: 'var(--accent-rose)', fontWeight: 700 }}>✕ Fail</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
};
