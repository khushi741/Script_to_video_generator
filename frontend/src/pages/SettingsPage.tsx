import React, { useEffect, useState } from 'react';
import {
  Cpu,
  HardDrive,
  Save,
  Trash2,
  CheckCircle2,
  RefreshCw,
  Volume2,
  Sliders,
} from 'lucide-react';
import { RuntimeConfigData, SystemHealth } from '../types';
import { fetchRuntimeConfig, saveRuntimeConfig, triggerStorageCleanup } from '../api';

interface SettingsPageProps {
  health: SystemHealth;
}

const EN_VOICES = [
  'en-US-AriaNeural',
  'en-US-ChristopherNeural',
  'en-GB-SoniaNeural',
  'en-IN-NeerjaNeural',
];

const HI_VOICES = ['hi-IN-SwaraNeural', 'hi-IN-MadhurNeural'];

export const SettingsPage: React.FC<SettingsPageProps> = ({ health }) => {
  const [data, setData] = useState<RuntimeConfigData | null>(null);
  const [model, setModel] = useState('llama3.1:8b');
  const [timeoutSec, setTimeoutSec] = useState(600);
  const [voiceEn, setVoiceEn] = useState('en-US-AriaNeural');
  const [voiceHi, setVoiceHi] = useState('hi-IN-SwaraNeural');
  const [qualityFlag, setQualityFlag] = useState('-qm');
  const [subtitlesEnabled, setSubtitlesEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadConfig = async () => {
    try {
      const res = await fetchRuntimeConfig();
      setData(res);
      setModel(res.config.llm?.model || 'llama3.1:8b');
      setTimeoutSec(res.config.llm?.timeout_seconds || 600);
      setVoiceEn(res.config.tts?.voices?.en || 'en-US-AriaNeural');
      setVoiceHi(res.config.tts?.voices?.hi || 'hi-IN-SwaraNeural');
      setQualityFlag(res.config.animation?.quality_flag || '-qm');
      setSubtitlesEnabled(res.config.subtitles?.enabled ?? true);
    } catch (err: any) {
      setNotice(`Could not load config: ${err.message}`);
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      await saveRuntimeConfig({
        llm_model: model,
        timeout_seconds: timeoutSec,
        tts_voice_en: voiceEn,
        tts_voice_hi: voiceHi,
        quality_flag: qualityFlag,
        subtitles_enabled: subtitlesEnabled,
      });
      setNotice('Configuration saved to config.yaml. New jobs will use these settings.');
      await loadConfig();
    } catch (err: any) {
      setNotice(`Save failed: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleCleanup = async () => {
    try {
      const res = await triggerStorageCleanup(0);
      setNotice(`Cleaned up ${res.files_removed} temporary audio/scene/subtitle files.`);
      await loadConfig();
    } catch (err: any) {
      setNotice(`Cleanup failed: ${err.message}`);
    }
  };

  const installedModels = data?.installed_models || [];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
            Engine & System Settings
          </h1>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Configure local Ollama models, Edge-TTS neural voices, render presets, and disk maintenance.
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={loadConfig}>
          <RefreshCw size={14} /> Refresh Diagnostics
        </button>
      </div>

      {notice && (
        <div
          style={{
            marginBottom: '1.25rem',
            padding: '0.85rem 1.15rem',
            borderRadius: '10px',
            background: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            color: '#A7F3D0',
            display: 'flex',
            alignItems: 'center',
            gap: '0.55rem',
            fontSize: '0.86rem',
          }}
        >
          <CheckCircle2 size={16} />
          {notice}
        </div>
      )}

      <div className="studio-grid">
        {/* Configuration Form */}
        <form className="glass-card" onSubmit={handleSave}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '1.25rem' }}>
            <Sliders size={18} style={{ color: 'var(--accent-cyan)' }} />
            <h2 style={{ fontSize: '1.12rem', fontWeight: 700 }}>Pipeline Configuration</h2>
          </div>

          <div className="form-group">
            <label className="form-label">
              <span>Active Ollama Model</span>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                {installedModels.length} installed locally
              </span>
            </label>
            {installedModels.length > 0 ? (
              <select
                className="form-select"
                value={model}
                onChange={(e) => setModel(e.target.value)}
              >
                {installedModels.map((m) => (
                  <option key={m.name} value={m.name}>
                    {m.name} ({m.size_gb} GB)
                  </option>
                ))}
                {!installedModels.some((m) => m.name === model) && (
                  <option value={model}>{model}</option>
                )}
              </select>
            ) : (
              <input
                type="text"
                className="form-input"
                value={model}
                onChange={(e) => setModel(e.target.value)}
              />
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">LLM Timeout (seconds)</label>
              <input
                type="number"
                min={30}
                max={1800}
                className="form-input"
                value={timeoutSec}
                onChange={(e) => setTimeoutSec(Number(e.target.value))}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Render Resolution Preset</label>
              <select
                className="form-select"
                value={qualityFlag}
                onChange={(e) => setQualityFlag(e.target.value)}
              >
                <option value="-ql">480p Fast Preview (-ql)</option>
                <option value="-qm">720p Standard HD (-qm)</option>
                <option value="-qh">1080p Full HD (-qh)</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="form-label">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Volume2 size={13} /> English Voice
                </span>
              </label>
              <select
                className="form-select"
                value={voiceEn}
                onChange={(e) => setVoiceEn(e.target.value)}
              >
                {EN_VOICES.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Volume2 size={13} /> Hindi Voice
                </span>
              </label>
              <select
                className="form-select"
                value={voiceHi}
                onChange={(e) => setVoiceHi(e.target.value)}
              >
                {HI_VOICES.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.8rem 1rem', borderRadius: '10px', background: 'rgba(15, 23, 42, 0.85)', border: '1px solid var(--border-subtle)' }}>
            <div>
              <div style={{ fontSize: '0.86rem', fontWeight: 600 }}>Burned-in Whisper Subtitles</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Align narration with faster-whisper int8 and burn captions into MP4
              </div>
            </div>
            <input
              type="checkbox"
              checked={subtitlesEnabled}
              onChange={(e) => setSubtitlesEnabled(e.target.checked)}
              style={{ width: '18px', height: '18px', accentColor: '#38BDF8', cursor: 'pointer' }}
            />
          </div>

          <button type="submit" className="btn-gradient" style={{ width: '100%' }} disabled={saving}>
            <Save size={16} />
            {saving ? 'Saving Configuration...' : 'Save Engine Settings'}
          </button>
        </form>

        {/* Diagnostics & Storage */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="glass-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '1rem' }}>
              <Cpu size={18} style={{ color: 'var(--accent-indigo)' }} />
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Runtime Diagnostics</h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
              <div className="engine-mini-row" style={{ padding: '0.75rem 0.9rem' }}>
                <span>Ollama Host ({data?.config.llm?.host || 'http://localhost:11434'})</span>
                <span style={{ color: health.ollama_running ? 'var(--accent-emerald)' : 'var(--accent-rose)', fontWeight: 700 }}>
                  {health.ollama_running ? 'Connected' : 'Offline'}
                </span>
              </div>
              <div className="engine-mini-row" style={{ padding: '0.75rem 0.9rem' }}>
                <span>FFmpeg Video Muxer</span>
                <span style={{ color: health.ffmpeg_installed ? 'var(--accent-emerald)' : 'var(--accent-rose)', fontWeight: 700 }}>
                  {health.ffmpeg_installed ? 'Ready' : 'Missing'}
                </span>
              </div>
              <div className="engine-mini-row" style={{ padding: '0.75rem 0.9rem' }}>
                <span>Whisper Model</span>
                <span style={{ color: 'var(--accent-cyan)', fontFamily: 'var(--font-mono)' }}>
                  {data?.config.subtitles?.whisper_model || 'base'} (int8 CPU)
                </span>
              </div>
            </div>
          </div>

          <div className="glass-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '1rem' }}>
              <HardDrive size={18} style={{ color: 'var(--accent-amber)' }} />
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Storage & Maintenance</h2>
            </div>

            <div className="metrics-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
              <div className="metric-box">
                <div className="metric-val" style={{ fontSize: '1.25rem' }}>
                  {data?.storage.total_mb ?? 0} MB
                </div>
                <div className="metric-lbl">Total Used</div>
              </div>
              <div className="metric-box">
                <div className="metric-val" style={{ fontSize: '1.25rem' }}>
                  {data?.storage.output_videos ?? 0}
                </div>
                <div className="metric-lbl">Final MP4s</div>
              </div>
              <div className="metric-box">
                <div className="metric-val" style={{ fontSize: '1.25rem', color: 'var(--accent-amber)' }}>
                  {data?.storage.temp_files ?? 0}
                </div>
                <div className="metric-lbl">Temp Files</div>
              </div>
            </div>

            <button
              type="button"
              className="btn-danger-ghost"
              style={{ width: '100%', padding: '0.7rem' }}
              onClick={handleCleanup}
            >
              <Trash2 size={15} />
              Purge Temporary Audio, Scene & Subtitle Cache
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
