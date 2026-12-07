export interface SceneQualityReport {
  scene_id: number;
  visual_type: string;
  render_success: boolean;
  audio_duration: number;
  video_duration: number;
  duration_mismatch: number;
  retry_count: number;
  used_fallback: boolean;
  error_message?: string | null;
}

export interface QualityReport {
  topic: string;
  language: string;
  total_scenes: number;
  successful_scenes: number;
  overall_success_rate: number;
  avg_duration_mismatch: number;
  hallucination_detected: boolean;
  unsupported_claims: string[];
  scenes: SceneQualityReport[];
}

export interface JobResult {
  status: string;
  session_id: string;
  topic: string;
  avatar_id?: string;
  thumbnail_path?: string;
  video_path: string;
  script_path: string;
  quality_report_path: string;
  quality_report?: QualityReport | null;
  duration_seconds: number;
  job_id?: string;
}

export interface JobStatus {
  job_id: string;
  topic: string;
  status: "pending" | "running" | "completed" | "failed";
  progress: number;
  message: string;
  result?: JobResult | null;
  error?: string | null;
  created_at?: number | null;
  updated_at?: number | null;
}

export interface GenerateRequest {
  topic: string;
  input_text?: string;
  pdf_filename?: string;
  language: "en" | "hi";
  target_audience: string;
  avatar_id?: string;
}

export interface AvatarItem {
  id: string;
  name: string;
  role: string;
  tagline: string;
  accent: string;
  voice_en: string;
  voice_hi: string;
  image_url: string;
}

export interface SystemHealth {
  status: string;
  ffmpeg_installed: boolean;
  manim_installed?: boolean;
  ollama_running: boolean;
}

export interface SceneScriptItem {
  scene_id: number;
  title: string;
  narration: string;
  visual_type: "title" | "bullets" | "equation" | "graph" | "diagram";
  visual_data: Record<string, any>;
}

export interface VideoScriptData {
  topic: string;
  target_audience?: string;
  language: "en" | "hi";
  scenes: SceneScriptItem[];
}

export interface InstalledOllamaModel {
  name: string;
  size_gb: number;
}

export interface RuntimeConfigData {
  config: {
    llm?: {
      host?: string;
      model?: string;
      timeout_seconds?: number;
      temperature?: number;
      max_retries?: number;
      keep_alive?: string;
    };
    tts?: {
      default_engine?: string;
      default_language?: string;
      voices?: {
        en?: string;
        hi?: string;
      };
    };
    animation?: {
      engine?: string;
      mode?: string;
      resolution?: string;
      quality_flag?: string;
      fps?: number;
    };
    subtitles?: {
      enabled?: boolean;
      whisper_model?: string;
    };
  };
  installed_models: InstalledOllamaModel[];
  storage: {
    total_mb: number;
    temp_files: number;
    output_videos: number;
  };
}

export interface ConfigUpdatePayload {
  llm_model?: string;
  timeout_seconds?: number;
  tts_voice_en?: string;
  tts_voice_hi?: string;
  subtitles_enabled?: boolean;
  quality_flag?: string;
}
