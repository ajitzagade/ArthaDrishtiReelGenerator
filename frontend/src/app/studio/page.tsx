'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useDropzone } from 'react-dropzone';
import { previewScript, fileToBase64 } from '@/lib/api';
import type { Language, GeneratedScript } from '@/types';
import { LANGUAGE_LABELS } from '@/types';

const TOPICS = [
  'Benefits of Term Insurance',
  'Power of Compounding with SIP',
  'Why you need an Emergency Fund',
  'ELSS Tax Saving Mutual Funds',
  'How to start investing at 25',
  'Difference between FD and Mutual Fund',
];

export default function StudioPage() {
  const router = useRouter();

  const [topic, setTopic] = useState('');
  const [language, setLanguage] = useState<Language>('marathi');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageB64, setImageB64] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Dropzone
  const onDrop = useCallback(async (accepted: File[]) => {
    const file = accepted[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    const b64 = await fileToBase64(file);
    setImageB64(b64);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/jpeg': [], 'image/png': [], 'image/webp': [] },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024, // 10 MB
  });

  const handleGenerate = async () => {
    if (!topic.trim()) { setError('Please enter a topic.'); return; }
    if (!imageB64) { setError('Please upload a reference photo.'); return; }
    setError(null);
    setIsGenerating(true);

    try {
      // Step 1: Preview the script so user can review before committing
      const script = await previewScript(topic, language, imageB64) as GeneratedScript;

      // Store context in sessionStorage for the review page
      sessionStorage.setItem('reel_topic', topic);
      sessionStorage.setItem('reel_language', language);
      sessionStorage.setItem('reel_image_b64', imageB64);
      sessionStorage.setItem('reel_script', JSON.stringify(script));

      router.push('/studio/preview/review');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate script. Check your API keys.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <main style={{ minHeight: '100vh', position: 'relative', zIndex: 1 }}>
      {/* Header */}
      <header style={{
        position: 'sticky', top: 0, zIndex: 50,
        background: 'rgba(4, 6, 15, 0.85)',
        backdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(201,168,76,0.1)',
        padding: '16px 24px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <a href="/" style={{ textDecoration: 'none' }}>
          <span style={{
            fontSize: '1.25rem', fontWeight: 800,
            background: 'linear-gradient(135deg, #f0f4ff, #c9a84c)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          }}>
            अर्थदृष्टी Studio
          </span>
        </a>
        <span className="badge badge-active">Beta</span>
      </header>

      <div style={{ maxWidth: 1000, margin: '0 auto', padding: '48px 24px' }}>
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <h1 style={{ fontSize: '2rem', marginBottom: 8 }}>Create a New Reel</h1>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 48 }}>
            Upload a photo, choose a topic, and let AI write and produce your reel.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 32 }}>
            {/* Left column: Image upload */}
            <div>
              <label style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Reference Photo
              </label>
              <div
                {...getRootProps()}
                style={{
                  border: `2px dashed ${isDragActive ? 'var(--brand-glow)' : 'rgba(138,155,199,0.2)'}`,
                  borderRadius: 'var(--radius-lg)',
                  background: isDragActive ? 'rgba(76,110,245,0.05)' : 'rgba(7,13,31,0.4)',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  overflow: 'hidden',
                  aspectRatio: '3/4',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <input {...getInputProps()} id="photo-upload" />
                {imagePreview ? (
                  <img
                    src={imagePreview}
                    alt="Narrator preview"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <div style={{ textAlign: 'center', padding: 24 }}>
                    <div style={{ fontSize: 40, marginBottom: 12 }}>📸</div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                      {isDragActive ? 'Drop here!' : 'Drag & drop or click to upload'}
                    </p>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: 8 }}>
                      JPG, PNG, WebP · Max 10MB
                    </p>
                  </div>
                )}
              </div>

              {imagePreview && (
                <button
                  onClick={() => { setImageFile(null); setImagePreview(null); setImageB64(null); }}
                  className="btn-ghost"
                  style={{ width: '100%', marginTop: 12, fontSize: '0.85rem' }}
                >
                  ✕ Remove photo
                </button>
              )}
            </div>

            {/* Right column: Topic + Language */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              {/* Language */}
              <div>
                <label htmlFor="language-select" style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  Language
                </label>
                <select
                  id="language-select"
                  className="input-field select-field"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as Language)}
                >
                  {Object.entries(LANGUAGE_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </div>

              {/* Topic */}
              <div style={{ flexGrow: 1 }}>
                <label htmlFor="topic-input" style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  Topic
                </label>
                <textarea
                  id="topic-input"
                  className="input-field textarea-field"
                  placeholder="e.g. Benefits of Term Insurance for young families"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  style={{ minHeight: 100 }}
                />

                {/* Suggested topics */}
                <div style={{ marginTop: 16 }}>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 10 }}>
                    Quick suggestions:
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {TOPICS.map((t) => (
                      <button
                        key={t}
                        onClick={() => setTopic(t)}
                        style={{
                          padding: '6px 14px',
                          background: topic === t ? 'rgba(76,110,245,0.2)' : 'rgba(138,155,199,0.08)',
                          border: `1px solid ${topic === t ? 'rgba(76,110,245,0.4)' : 'rgba(138,155,199,0.15)'}`,
                          borderRadius: 100,
                          color: topic === t ? 'var(--brand-glow)' : 'var(--text-secondary)',
                          fontSize: '0.8rem',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Error */}
              <AnimatePresence>
                {error && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    style={{
                      padding: '12px 16px',
                      background: 'rgba(239,68,68,0.1)',
                      border: '1px solid rgba(239,68,68,0.25)',
                      borderRadius: 'var(--radius-md)',
                      color: 'var(--status-error)',
                      fontSize: '0.9rem',
                    }}
                  >
                    ⚠️ {error}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Generate button */}
              <button
                id="generate-script-btn"
                onClick={handleGenerate}
                disabled={isGenerating || !topic.trim() || !imageB64}
                className="btn-gold"
                style={{
                  width: '100%',
                  fontSize: '1rem',
                  padding: '16px',
                  opacity: (isGenerating || !topic.trim() || !imageB64) ? 0.6 : 1,
                  cursor: (isGenerating || !topic.trim() || !imageB64) ? 'not-allowed' : 'pointer',
                }}
              >
                {isGenerating ? (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 12, justifyContent: 'center' }}>
                    <span style={{ display: 'flex', gap: 4 }}>
                      <span className="loading-dot" />
                      <span className="loading-dot" />
                      <span className="loading-dot" />
                    </span>
                    Writing script with AI...
                  </span>
                ) : '✨  Generate Script Preview'}
              </button>

              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                You can review and edit each scene before generating the video.
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </main>
  );
}
