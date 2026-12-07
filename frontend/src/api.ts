import {
  AvatarItem,
  ConfigUpdatePayload,
  GenerateRequest,
  JobStatus,
  RuntimeConfigData,
  SystemHealth,
  VideoScriptData,
} from './types';

const API_BASE =
  (import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace(/\/$/, '') : '') + '/api';

export async function checkSystemHealth(): Promise<SystemHealth> {
  try {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) throw new Error('Health check failed');
    return await res.json();
  } catch {
    return {
      status: 'offline',
      ffmpeg_installed: false,
      manim_installed: false,
      ollama_running: false,
    };
  }
}

export async function uploadPdf(file: File): Promise<{ filename: string; path: string; size_bytes?: number }> {
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch(`${API_BASE}/upload-pdf`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || 'Failed to upload PDF');
  }

  return await res.json();
}

export async function startVideoGeneration(req: GenerateRequest): Promise<string> {
  const res = await fetch(`${API_BASE}/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || 'Failed to start video generation');
  }

  const data = await res.json();
  return data.job_id;
}

export async function fetchJobStatus(jobId: string): Promise<JobStatus> {
  const res = await fetch(`${API_BASE}/status/${encodeURIComponent(jobId)}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch job status: ${res.statusText}`);
  }
  return await res.json();
}

export async function fetchAllJobs(): Promise<JobStatus[]> {
  const res = await fetch(`${API_BASE}/jobs`);
  if (!res.ok) {
    throw new Error('Failed to load video library');
  }
  const data = await res.json();
  return data.jobs || [];
}

export async function deleteJob(jobId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/jobs/${encodeURIComponent(jobId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new Error('Failed to delete production');
  }
}

export async function fetchScriptData(identifier: string): Promise<VideoScriptData | null> {
  const res = await fetch(`${API_BASE}/script/${encodeURIComponent(identifier)}`);
  if (!res.ok) return null;
  return await res.json();
}

export async function fetchRuntimeConfig(): Promise<RuntimeConfigData> {
  const res = await fetch(`${API_BASE}/config`);
  if (!res.ok) {
    throw new Error('Failed to load runtime config');
  }
  return await res.json();
}

export async function saveRuntimeConfig(payload: ConfigUpdatePayload): Promise<void> {
  const res = await fetch(`${API_BASE}/config`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error('Failed to save settings');
  }
}

export async function triggerStorageCleanup(maxAgeHours = 48): Promise<{ files_removed: number }> {
  const res = await fetch(`${API_BASE}/cleanup?max_age_hours=${maxAgeHours}`, {
    method: 'POST',
  });
  if (!res.ok) {
    throw new Error('Failed to clean temporary storage');
  }
  return await res.json();
}

export function getVideoDownloadUrl(identifier: string): string {
  return `${API_BASE}/video/${encodeURIComponent(identifier)}`;
}

export function getVideoThumbnailUrl(identifier: string): string {
  return `${API_BASE}/thumbnail/${encodeURIComponent(identifier)}`;
}

export function getAvatarImageUrl(avatarId: string): string {
  return `${API_BASE}/avatars/${encodeURIComponent(avatarId)}/image`;
}

export async function fetchAvatars(): Promise<AvatarItem[]> {
  try {
    const res = await fetch(`${API_BASE}/avatars`);
    if (!res.ok) return [];
    const data = await res.json();
    return data.avatars || [];
  } catch {
    return [];
  }
}
