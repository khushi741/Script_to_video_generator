import React, { useState } from 'react';
import { Play, Download, Trash2, Clock, CheckCircle2 } from 'lucide-react';
import { JobStatus } from '../types';
import { getAvatarImageUrl, getVideoDownloadUrl, getVideoThumbnailUrl } from '../api';
import { useRouter } from '../router';

interface VideoCardProps {
  job: JobStatus;
  showExtendedActions?: boolean;
  isDeleting?: boolean;
  onDelete?: (jobId: string) => void;
}

const AVATAR_NAMES: Record<string, string> = {
  aria: 'Dr. Aria',
  atlas: 'Prof. Atlas',
  nova: 'Prof. Nova',
};

export const VideoCard: React.FC<VideoCardProps> = ({
  job,
  showExtendedActions = false,
  isDeleting = false,
  onDelete,
}) => {
  const { navigate } = useRouter();
  const [thumbError, setThumbError] = useState(false);
  const report = job.result?.quality_report;
  const mediaId = job.result?.session_id || job.job_id;
  const avatarId = job.result?.avatar_id || 'aria';
  const avatarName = AVATAR_NAMES[avatarId] || 'Dr. Aria';
  const thumbnailUrl = getVideoThumbnailUrl(mediaId);
  const downloadUrl = getVideoDownloadUrl(mediaId);

  const formatDate = (ts?: number | null) => {
    if (!ts) return 'Local render';
    return new Date(ts * 1000).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const showGeneratedThumb = job.status === 'completed' && !thumbError;

  return (
    <div className="video-card">
      <div
        className="video-card-poster"
        onClick={() => job.status === 'completed' && navigate(`/watch/${encodeURIComponent(job.job_id)}`)}
      >
        {showGeneratedThumb ? (
          <img
            src={thumbnailUrl}
            alt={job.topic}
            className="video-card-thumb"
            loading="lazy"
            onError={() => setThumbError(true)}
          />
        ) : (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '1.1rem 1.4rem',
            }}
          >
            <div style={{ maxWidth: '58%' }}>
              <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--accent-cyan)', letterSpacing: '0.06em', marginBottom: '0.35rem' }}>
                TAUGHT BY {avatarName.toUpperCase()}
              </div>
              <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#F8FAFC', lineHeight: 1.3 }}>
                {job.topic.slice(0, 48)}
              </div>
            </div>
            <img
              src={getAvatarImageUrl(avatarId)}
              alt={avatarName}
              style={{
                width: '92px',
                height: '92px',
                borderRadius: '50%',
                objectFit: 'cover',
                border: '3px solid var(--accent-cyan)',
                boxShadow: '0 8px 24px rgba(56, 189, 248, 0.25)',
              }}
            />
          </div>
        )}

        <div
          style={{
            position: 'relative',
            zIndex: 2,
            width: '48px',
            height: '48px',
            borderRadius: '50%',
            background: 'rgba(5, 8, 17, 0.72)',
            backdropFilter: 'blur(6px)',
            border: '1px solid rgba(56, 189, 248, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fff',
          }}
        >
          <Play size={19} />
        </div>

        <span
          className={`badge-tag ${job.status}`}
          style={{ position: 'absolute', top: '10px', right: '10px', zIndex: 3 }}
        >
          {job.status}
        </span>

        {/* Compact Avatar Pill */}
        <div
          style={{
            position: 'absolute',
            bottom: '10px',
            left: '10px',
            zIndex: 3,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.2rem 0.55rem 0.2rem 0.24rem',
            borderRadius: '9999px',
            background: 'rgba(5, 8, 17, 0.86)',
            backdropFilter: 'blur(8px)',
            border: '1px solid rgba(56, 189, 248, 0.35)',
          }}
        >
          <img
            src={getAvatarImageUrl(avatarId)}
            alt={avatarName}
            style={{ width: '22px', height: '22px', borderRadius: '50%', objectFit: 'cover' }}
          />
          <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#F8FAFC' }}>
            {avatarName}
          </span>
        </div>
      </div>

      <div className="video-card-body">
        <div className="video-card-title">{job.topic}</div>

        <div className="video-card-meta">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <Clock size={12} /> {formatDate(job.created_at)}
          </span>
          {report?.total_scenes ? (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <CheckCircle2 size={12} style={{ color: 'var(--accent-emerald)' }} />
              {report.total_scenes} scenes · {report.overall_success_rate}%
            </span>
          ) : null}
        </div>

        {job.status === 'running' && (
          <div style={{ fontSize: '0.78rem', color: 'var(--accent-cyan)' }}>
            {Math.round((job.progress || 0) * 100)}% — {job.message}
          </div>
        )}
        {job.status === 'failed' && job.error && (
          <div style={{ fontSize: '0.76rem', color: '#FDA4AF' }}>{job.error.slice(0, 110)}</div>
        )}

        <div className="video-card-actions">
          {job.status === 'completed' ? (
            <>
              <button
                type="button"
                className="btn-gradient"
                style={{ flex: 1, padding: '0.5rem 0.75rem', fontSize: '0.8rem' }}
                onClick={() => navigate(`/watch/${encodeURIComponent(job.job_id)}`)}
              >
                <Play size={13} /> Watch & Inspect
              </button>
              {showExtendedActions && (
                <a
                  href={downloadUrl}
                  download={`${job.topic.slice(0, 28)}.mp4`}
                  className="btn-secondary"
                  style={{ padding: '0.5rem 0.75rem' }}
                  title="Download MP4"
                >
                  <Download size={14} />
                </a>
              )}
            </>
          ) : (
            <button
              type="button"
              className="btn-secondary"
              style={{ flex: 1, padding: '0.5rem 0.75rem', fontSize: '0.8rem' }}
              onClick={() => navigate('/studio')}
            >
              View Studio Status
            </button>
          )}

          {showExtendedActions && onDelete && (
            <button
              type="button"
              className="btn-danger-ghost"
              disabled={isDeleting}
              onClick={() => onDelete(job.job_id)}
              title="Delete from library"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
