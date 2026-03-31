'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { generateReel } from '@/lib/api';
import type { GeneratedScript, Scene } from '@/types';

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const SCENE_TITLES = [
  'The Hook', 'The Misconception', 'The Solution', 'The Example',
  'The Growth', 'The Core Concept', 'Call to Action', 'The Outro',
];

export default function ReviewPage() {
  const router = useRouter();
  const [script, setScript] = useState<GeneratedScript | null>(null);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [expandedScene, setExpandedScene] = useState<number | null>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const raw = sessionStorage.getItem('reel_script');
    if (!raw) { router.push('/studio'); return; }
    const parsed: GeneratedScript = JSON.parse(raw);
    setScript(parsed);
    setScenes(parsed.scenes);
  }, [router]);

  const updateScene = (idx: number, field: keyof Scene, value: string) => {
    setScenes((prev) => prev.map((s, i) => i === idx ? { ...s, [field]: value } : s));
  };

  const handleGenerateVideo = async () => {
    setError(null);
    setIsSubmitting(true);

    const topic = sessionStorage.getItem('reel_topic') || '';
    const language = sessionStorage.getItem('reel_language') || 'marathi';
    const imageB64 = sessionStorage.getItem('reel_image_b64') || '';

    try {
      const { job_id } = await generateReel({
        topic, language, image_b64: imageB64,
        custom_scenes: scenes,
      });
      // Store jobId and navigate to progress
      sessionStorage.setItem('reel_job_id', job_id);
      router.push('/studio/preview/progress');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start generation');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!script) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ display: 'flex', gap: 6 }}>
          <span className="loading-dot" /><span className="loading-dot" /><span className="loading-dot" />
        </div>
      </div>
    );
  }

  return (
    <main style={{ minHeight: '100vh', position: 'relative', zIndex: 1 }}>
      {/* Header */}
      <header style={{
        position: 'sticky', top: 0, zIndex: 50,
        background: 'rgba(4,6,15,0.9)', backdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(201,168,76,0.1)',
        padding: '16px 24px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <button onClick={() => router.push('/studio')} className="btn-ghost" style={{ padding: '8px 16px', fontSize: '0.85rem' }}>
          ← Back
        </button>
        <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>Review Your Script</span>
        <button
          id="generate-video-btn"
          onClick={handleGenerateVideo}
          disabled={isSubmitting}
          className="btn-gold"
          style={{ padding: '10px 24px', fontSize: '0.9rem', opacity: isSubmitting ? 0.7 : 1 }}
        >
          {isSubmitting ? 'Starting...' : '🎬 Generate Video'}
        </button>
      </header>

      <div style={{ maxWidth: 900, margin: '0 auto', padding: '40px 24px' }}>
        {/* Overview */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card"
          style={{ padding: 24, marginBottom: 32 }}
        >
          <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            Script Overview
          </p>
          <p style={{ color: 'var(--text-secondary)', lineHeight: 1.7 }}>{script.overview}</p>
        </motion.div>

        {/* Scenes */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {scenes.map((scene, idx) => {
            const isExpanded = expandedScene === scene.scene_number;
            return (
              <motion.div
                key={scene.scene_number}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                className="glass-card"
                style={{ overflow: 'hidden' }}
              >
                {/* Scene header */}
                <button
                  onClick={() => setExpandedScene(isExpanded ? null : scene.scene_number)}
                  style={{
                    width: '100%', padding: '20px 24px',
                    background: 'transparent', border: 'none',
                    display: 'flex', alignItems: 'center', gap: 16,
                    cursor: 'pointer', textAlign: 'left',
                  }}
                >
                  {/* Scene number badge */}
                  <span style={{
                    minWidth: 36, height: 36,
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, var(--brand-accent), var(--brand-glow))',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '0.85rem', fontWeight: 700, color: 'white',
                  }}>
                    {scene.scene_number}
                  </span>

                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>
                        {scene.title || SCENE_TITLES[idx]}
                      </span>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                        {formatTime(scene.start_time)} – {formatTime(scene.end_time)}
                      </span>
                    </div>
                    {!isExpanded && (
                      <p style={{
                        color: 'var(--text-secondary)', fontSize: '0.85rem',
                        marginTop: 4, overflow: 'hidden',
                        display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical',
                      }}>
                        {scene.voiceover}
                      </p>
                    )}
                  </div>

                  <span style={{ color: 'var(--text-muted)', transition: 'transform 0.2s', transform: isExpanded ? 'rotate(180deg)' : 'none' }}>
                    ▾
                  </span>
                </button>

                {/* Expanded editor */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      style={{ overflow: 'hidden' }}
                    >
                      <div style={{
                        padding: '0 24px 24px',
                        borderTop: '1px solid rgba(138,155,199,0.08)',
                        paddingTop: 20,
                        display: 'flex', flexDirection: 'column', gap: 20,
                      }}>
                        {/* Voiceover */}
                        <div>
                          <label style={{
                            fontSize: '0.75rem', fontWeight: 600,
                            color: 'var(--text-muted)', display: 'block',
                            marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.08em',
                          }}>
                            🎙️ Voiceover
                          </label>
                          <textarea
                            id={`voiceover-scene-${scene.scene_number}`}
                            className="input-field textarea-field font-devanagari"
                            value={scene.voiceover}
                            onChange={(e) => updateScene(idx, 'voiceover', e.target.value)}
                            style={{ minHeight: 80, fontSize: '1rem', lineHeight: 1.8 }}
                          />
                        </div>

                        {/* Action prompt */}
                        <div>
                          <label style={{
                            fontSize: '0.75rem', fontWeight: 600,
                            color: 'var(--text-muted)', display: 'block',
                            marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.08em',
                          }}>
                            🎬 I2V Action Prompt (English)
                          </label>
                          <textarea
                            id={`action-scene-${scene.scene_number}`}
                            className="input-field textarea-field"
                            value={scene.action_prompt}
                            onChange={(e) => updateScene(idx, 'action_prompt', e.target.value)}
                            style={{ minHeight: 60, fontSize: '0.9rem' }}
                          />
                        </div>

                        {/* Overlay description */}
                        <div>
                          <label style={{
                            fontSize: '0.75rem', fontWeight: 600,
                            color: 'var(--text-muted)', display: 'block',
                            marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.08em',
                          }}>
                            🖼️ Overlay Graphic
                          </label>
                          <input
                            id={`overlay-scene-${scene.scene_number}`}
                            type="text"
                            className="input-field"
                            value={scene.overlay_description}
                            onChange={(e) => updateScene(idx, 'overlay_description', e.target.value)}
                          />
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>

        {/* Error */}
        {error && (
          <div style={{
            marginTop: 24, padding: '16px',
            background: 'rgba(239,68,68,0.1)',
            border: '1px solid rgba(239,68,68,0.25)',
            borderRadius: 'var(--radius-md)',
            color: 'var(--status-error)',
          }}>
            ⚠️ {error}
          </div>
        )}

        {/* Bottom CTA */}
        <div style={{ marginTop: 40, display: 'flex', justifyContent: 'center' }}>
          <button
            onClick={handleGenerateVideo}
            disabled={isSubmitting}
            className="btn-gold"
            style={{ fontSize: '1.05rem', padding: '16px 48px', opacity: isSubmitting ? 0.7 : 1 }}
          >
            {isSubmitting ? 'Starting generation...' : '🚀 Generate Final Video'}
          </button>
        </div>
      </div>
    </main>
  );
}
