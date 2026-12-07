import React, { useState, useEffect, useCallback } from 'react';
import { StudioShell } from './components/StudioShell';
import { OverviewPage } from './pages/OverviewPage';
import { StudioPage } from './pages/StudioPage';
import { LibraryPage } from './pages/LibraryPage';
import { WatchPage } from './pages/WatchPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';
import { GenerateRequest, JobStatus, JobResult, SystemHealth } from './types';
import {
  checkSystemHealth,
  startVideoGeneration,
  fetchJobStatus,
  fetchAllJobs,
} from './api';
import { RouterProvider, useRouter } from './router';

const AppWorkspace: React.FC = () => {
  const { route, navigate } = useRouter();
  const [health, setHealth] = useState<SystemHealth>({
    status: 'checking',
    ffmpeg_installed: false,
    ollama_running: false,
  });

  const [jobs, setJobs] = useState<JobStatus[]>([]);
  const [currentJobId, setCurrentJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState<JobResult | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const loadJobs = useCallback(async () => {
    try {
      const list = await fetchAllJobs();
      setJobs(list);
    } catch {
      // Keep previous list on transient error
    }
  }, []);

  // Poll backend health with quick transient retry
  useEffect(() => {
    let active = true;
    const refreshHealth = async () => {
      const next = await checkSystemHealth();
      if (!active) return;
      if (next.status === 'offline') {
        setTimeout(async () => {
          const retry = await checkSystemHealth();
          if (active) setHealth(retry);
        }, 1500);
      } else {
        setHealth(next);
      }
    };
    refreshHealth();
    loadJobs();

    const interval = setInterval(() => {
      refreshHealth();
      loadJobs();
    }, 10000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [loadJobs]);

  // Poll active generation job status
  useEffect(() => {
    if (!isGenerating || !currentJobId) return;

    const pollInterval = setInterval(async () => {
      try {
        const status = await fetchJobStatus(currentJobId);
        setJobStatus(status);

        if (status.status === 'completed') {
          setIsGenerating(false);
          if (status.result) {
            setResult({ ...status.result, job_id: status.job_id });
          }
          loadJobs();
          clearInterval(pollInterval);
        } else if (status.status === 'failed') {
          setIsGenerating(false);
          setErrorBanner(status.error || 'Video generation failed.');
          loadJobs();
          clearInterval(pollInterval);
        }
      } catch (err) {
        console.error('Polling error:', err);
      }
    }, 1800);

    return () => clearInterval(pollInterval);
  }, [isGenerating, currentJobId, loadJobs]);

  const handleStartGeneration = async (req: GenerateRequest) => {
    setErrorBanner(null);
    setResult(null);
    try {
      setIsGenerating(true);
      const jobId = await startVideoGeneration(req);
      setCurrentJobId(jobId);
      setJobStatus({
        job_id: jobId,
        topic: req.topic,
        status: 'running',
        progress: 0.05,
        message: 'Initializing local AI pipeline...',
      });
      navigate('/studio');
      loadJobs();
    } catch (err: any) {
      setIsGenerating(false);
      setErrorBanner(err.message || 'Failed to start pipeline');
    }
  };

  const activeRenderCount = jobs.filter((j) => j.status === 'running').length + (isGenerating ? 0 : 0);

  return (
    <StudioShell
      health={health}
      totalJobs={jobs.length}
      activeRenderCount={activeRenderCount}
    >
      {route.page === 'overview' && <OverviewPage health={health} jobs={jobs} />}
      {route.page === 'studio' && (
        <StudioPage
          onGenerate={handleStartGeneration}
          isGenerating={isGenerating}
          jobStatus={jobStatus}
          result={result}
          errorBanner={errorBanner}
          onDismissError={() => setErrorBanner(null)}
        />
      )}
      {route.page === 'library' && <LibraryPage jobs={jobs} onRefreshJobs={loadJobs} />}
      {route.page === 'watch' && <WatchPage id={route.id} jobs={jobs} />}
      {route.page === 'analytics' && <AnalyticsPage jobs={jobs} />}
      {route.page === 'settings' && <SettingsPage health={health} />}
    </StudioShell>
  );
};

export const App: React.FC = () => (
  <RouterProvider>
    <AppWorkspace />
  </RouterProvider>
);

export default App;
