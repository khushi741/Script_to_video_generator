import React, { useState } from 'react';
import { Search, Film, Plus, RefreshCw } from 'lucide-react';
import { JobStatus } from '../types';
import { deleteJob } from '../api';
import { VideoCard } from '../components/VideoCard';
import { useRouter } from '../router';

interface LibraryPageProps {
  jobs: JobStatus[];
  onRefreshJobs: () => Promise<void>;
}

export const LibraryPage: React.FC<LibraryPageProps> = ({ jobs, onRefreshJobs }) => {
  const { navigate } = useRouter();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'completed' | 'running' | 'failed'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = jobs.filter((job) => {
    const matchesSearch = job.topic.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === 'all' || job.status === filter;
    return matchesSearch && matchesFilter;
  });

  const handleDelete = async (jobId: string) => {
    setBusyId(jobId);
    try {
      await deleteJob(jobId);
      await onRefreshJobs();
    } catch (err: any) {
      alert(err.message || 'Delete failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
            Video Library & Vault
          </h1>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Manage every generated explainer video, download MP4 exports, or inspect scene quality reports.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.65rem' }}>
          <button type="button" className="btn-secondary" onClick={onRefreshJobs}>
            <RefreshCw size={14} /> Refresh
          </button>
          <button type="button" className="btn-gradient" onClick={() => navigate('/studio')}>
            <Plus size={16} /> New Production
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="library-toolbar">
        <div style={{ position: 'relative', flex: '1 1 280px', maxWidth: '420px' }}>
          <Search
            size={15}
            style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            className="form-input"
            style={{ paddingLeft: '2.35rem' }}
            placeholder="Search productions by topic..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          {(['all', 'completed', 'running', 'failed'] as const).map((status) => (
            <button
              key={status}
              type="button"
              className="pill-btn"
              style={{
                padding: '0.45rem 0.95rem',
                textTransform: 'capitalize',
                borderColor: filter === status ? 'var(--accent-cyan)' : undefined,
                color: filter === status ? '#fff' : undefined,
                background: filter === status ? 'rgba(56, 189, 248, 0.16)' : undefined,
              }}
              onClick={() => setFilter(status)}
            >
              {status} ({status === 'all' ? jobs.length : jobs.filter((j) => j.status === status).length})
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="glass-card" style={{ textAlign: 'center', padding: '3.5rem 1.5rem' }}>
          <Film size={36} style={{ color: 'var(--text-muted)', marginBottom: '0.75rem' }} />
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.35rem' }}>
            No matching productions found
          </h3>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
            Try clearing your filter or create a new explainer video in the Studio.
          </p>
          <button type="button" className="btn-gradient" onClick={() => navigate('/studio')}>
            <Plus size={15} /> Create Video
          </button>
        </div>
      ) : (
        <div className="library-grid">
          {filtered.map((job) => (
            <VideoCard
              key={job.job_id}
              job={job}
              showExtendedActions
              isDeleting={busyId === job.job_id}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
};
