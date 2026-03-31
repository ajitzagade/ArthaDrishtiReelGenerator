// Shared TypeScript types for frontend ↔ API contracts

export type Language = 'marathi' | 'hindi' | 'english';

export type JobStatus =
  | 'pending'
  | 'generating_script'
  | 'generating_audio'
  | 'generating_video'
  | 'syncing_lips'
  | 'assembling'
  | 'completed'
  | 'failed';

export type SceneStatus = 'pending' | 'in_progress' | 'completed' | 'failed';

export interface Scene {
  scene_number: number;
  start_time: number;
  end_time: number;
  title: string;
  voiceover: string;
  action_prompt: string;
  overlay_description: string;
  audio_url?: string;
  raw_video_url?: string;
  lipsync_video_url?: string;
  status: SceneStatus;
}

export interface GeneratedScript {
  overview: string;
  scenes: Scene[];
}

export interface JobScene {
  scene_number: number;
  title: string;
  status: SceneStatus;
  stage: string;
}

export interface JobStatusResponse {
  job_id: string;
  status: JobStatus;
  progress_pct: number;
  current_step: string;
  scenes: JobScene[];
  script?: GeneratedScript;
  download_url?: string;
  error?: string;
  created_at: string;
  updated_at: string;
}

export interface GenerateRequest {
  topic: string;
  language: Language;
  image_b64: string;
  voice_id?: string;
  custom_scenes?: Scene[];
}

export interface VoiceOption {
  voice_id: string;
  name: string;
  language: Language;
  preview_url?: string;
}

export const LANGUAGE_LABELS: Record<Language, string> = {
  marathi: 'मराठी (Marathi)',
  hindi: 'हिन्दी (Hindi)',
  english: 'English',
};

export const STATUS_LABELS: Record<JobStatus, string> = {
  pending: 'Queued',
  generating_script: 'Writing Script',
  generating_audio: 'Generating Audio',
  generating_video: 'Creating Video Clips',
  syncing_lips: 'Syncing Lip Movements',
  assembling: 'Assembling Final Reel',
  completed: 'Complete',
  failed: 'Failed',
};

export const SCENE_STAGE_ICONS: Record<string, string> = {
  queued: '⏳',
  audio: '🎙️',
  audio_done: '✅',
  video: '🎬',
  video_done: '✅',
  lipsync: '👄',
  lipsync_done: '✅',
  done: '✅',
};
