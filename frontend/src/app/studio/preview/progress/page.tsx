'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { useJobPolling } from '@/hooks/useJobPolling';
import type { JobStatusResponse, JobScene } from '@/types';
import { STATUS_LABELS, SCENE_STAGE_ICONS } from '@/types';

const PIPELINE_STEPS = [
  { key: 'generating_script', label: 'Writing Script', icon: '🧠' },
  { key: 'generating_audio', label: 'Generating Audio', icon: '🎙️' },
  { key: 'generating_video', label: 'Creating Video Clips', icon: '🎬' },
  { key: 'syncing_lips', label: 'Syncing Lip Movements', icon: '👄' },
  { key: 'assembling', label: 'Assembling Final Reel', icon: '✂️' },
  { key: 'completed', label: 'Done!', icon: '🎉' },
];

function SceneCard({ scene }: { scene: JobScene }) {
  const stageIcon = SCENE_STAGE_ICONS[scene.stage] || '⏳';
  const isActive = scene.status === 'in_progress';
  const isDone = scene.status === 'completed';

  return (
    <motion.div
      layout
      className="glass-card"
      style={{
        padding: '14px 18px',
        display: 'flex', alignItems: 'center', gap: 14,
        borderColor: isActive ? 'rgba(76,110,245,0.4)' : undefined,
        boxShadow: isActive ? '0 0 20px rgba(76,110,245,0.15)' : undefined,
      }}
    >
      <span style={{
        minWidth: 32, height: 32, borderRadius: '50%',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: isDone
          ? 'rgba(16,185,129,0.15)'
          : isActive
            ? 'rgba(76,110,245,0.2)'
            : 'rgba(74,90,132,0.1)',
        border: `1px solid ${isDone ? 'rgba(16,185,129,0.3)' : isActive ? 'rgba(76,110,245,0.4)' : 'rgba(74,90,132,0.2)'}`,
        fontSize: '0.75rem', fontWeight: 700,
        color: isDone ? 'var(--status-success)' : isActive ? 'var(--status-active)' : 'var(--status-pending)',
      }}>
        {scene.scene_number}
      </span>

      <div style={{ flex: 1 }}>
        <p style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-primary)' }}>
          {scene.title}
        </p>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>
          {scene.stage.replace(/_/g, ' ')}
        </p>
      </div>

      <span style={{ fontSize: '1.1rem' }}>
        {isActive ? (
          <span style={{ display: 'flex', gap: 3 }}>
            <span className="loading-dot" style={{ width: 5, height: 5 }} />
            <span className="loading-dot" style={{ width: 5, height: 5 }} />
            <span className="loading-dot" style={{ width: 5, height: 5 }} />
          </span>
        ) : stageIcon}
      </span>
    </motion.div>
  );
}

export default function ProgressPage() {
  const router = useRouter();
  const [jobId, setJobId] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    const id = sessionStorage.getItem('reel_job_id');
    if (!id) { router.push('/studio'); return; }
    setJobId(id);
  }, [router]);

  const { data } = useJobPolling({
    jobId,
    intervalMs: 3000,
    onComplete: () => setCompleted(true),
  });

  const job = data as JobStatusResponse | null;

  const currentStepIndex = job
    ? PIPELINE_STEPS.findIndex((s) => s.key === job.status)
    : -1;

  return (
    <main style={{ minHeight: '100vh', position: 'relative', zIndex: 1 }}>
      {/* Header */}
      <header style={{
        position: 'sticky', top: 0, zIndex: 50,
        background: 'rgba(4,6,15,0.9)', backdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(201,168,76,0.1)',
        padding: '16px 24px',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
          Generating Your Reel
        </span>
      </header>

      <div style={{ maxWidth: 800, margin: '0 auto', padding: '48px 24px' }}>
        {/* Progress bar */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card"
          style={{ padding: 32, marginBottom: 32 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <span style={{ fontWeight: 600, fontSize: '1rem' }}>
              {job ? STATUS_LABELS[job.status] : 'Initializing...'}
            </span>
            <span style={{ color: 'var(--text-gold)', fontWeight: 700, fontSize: '1.1rem' }}>
              {job?.progress_pct ?? 0}%
            </span>
          </div>

          <div className="progress-track">
            <motion.div
              className="progress-fill"
              initial={{ width: 0 }}
              animate={{ width: `${job?.progress_pct ?? 0}%` }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
            />
          </div>

          {job?.current_step && (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginTop: 12 }}>
              {job.current_step}
            </p>
          )}
        </motion.div>

        {/* Pipeline steps */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 32 }}>
          {PIPELINE_STEPS.map((step, i) => {
            const isDone = currentStepIndex > i || completed;
            const isActive = currentStepIndex === i && !completed;

            return (
              <motion.div
                key={step.key}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.06 }}
                style={{
                  padding: '16px',
                  borderRadius: 'var(--radius-md)',
                  background: isDone
                    ? 'rgba(16,185,129,0.08)'
                    : isActive
                      ? 'rgba(76,110,245,0.1)'
                      : 'rgba(7,13,31,0.4)',
                  border: `1px solid ${isDone
                    ? 'rgba(16,185,129,0.2)'
                    : isActive
                      ? 'rgba(76,110,245,0.3)'
                      : 'rgba(138,155,199,0.08)'}`,
                  textAlign: 'center',
                  transition: 'all 0.4s ease',
                }}
              >
                <div style={{ fontSize: 24, marginBottom: 8 }}>
                  {isDone ? '✅' : isActive ? step.icon : step.icon}
                </div>
                <p style={{
                  fontSize: '0.75rem', fontWeight: 500,
                  color: isDone ? 'var(--status-success)' : isActive ? 'var(--text-primary)' : 'var(--text-muted)',
                }}>
                  {step.label}
                </p>
              </motion.div>
            );
          })}
        </div>

        {/* Scene grid */}
        {job?.scenes && job.scenes.length > 0 && (
          <div>
            <h3 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 16 }}>
              Scene Progress
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {job.scenes.map((scene) => (
                <SceneCard key={scene.scene_number} scene={scene} />
              ))}
            </div>
          </div>
        )}

        {/* Completed state */}
        {completed && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className="glass-card-elevated"
            style={{ padding: 48, textAlign: 'center', marginTop: 32 }}
          >
            <div style={{ fontSize: 64, marginBottom: 16 }}>🎉</div>
            <h2 style={{ fontSize: '1.75rem', marginBottom: 12 }}>Your reel is ready!</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 32 }}>
              60-second • 1080×1920 • Subtitled • Disclaimer included
            </p>
            <button
              onClick={() => router.push('/studio/preview/result')}
              className="btn-gold"
              style={{ fontSize: '1.05rem', padding: '16px 48px' }}
            >
              🎬 Watch & Download
            </button>
          </motion.div>
        )}

        {/* Error state */}
        {job?.status === 'failed' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            style={{
              marginTop: 32, padding: 24,
              background: 'rgba(239,68,68,0.08)',
              border: '1px solid rgba(239,68,68,0.2)',
              borderRadius: 'var(--radius-lg)',
            }}
          >
            <h3 style={{ color: 'var(--status-error)', marginBottom: 8 }}>Generation Failed</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{job.error}</p>
            <button onClick={() => router.push('/studio')} className="btn-ghost" style={{ marginTop: 16 }}>
              ← Try Again
            </button>
          </motion.div>
        )}
      </div>
    </main>
  );
}
