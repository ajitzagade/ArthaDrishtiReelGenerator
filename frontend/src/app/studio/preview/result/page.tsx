'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { getDownloadUrl } from '@/lib/api';

export default function ResultPage() {
  const router = useRouter();
  const [jobId, setJobId] = useState<string | null>(null);
  const [topic, setTopic] = useState('');

  useEffect(() => {
    const id = sessionStorage.getItem('reel_job_id');
    const t = sessionStorage.getItem('reel_topic');
    if (!id) { router.push('/studio'); return; }
    setJobId(id);
    setTopic(t || 'Your Reel');
  }, [router]);

  const downloadUrl = jobId ? getDownloadUrl(jobId) : '';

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
          + New Reel
        </button>
        <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>अर्थदृष्टी Studio</span>
        <a href={downloadUrl} download className="btn-gold" style={{ padding: '10px 20px', fontSize: '0.9rem' }}>
          ⬇️ Download
        </a>
      </header>

      <div style={{ maxWidth: 900, margin: '0 auto', padding: '48px 24px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: 40, alignItems: 'start' }}>
          {/* Video player */}
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="video-frame-9-16">
              {jobId && (
                <video
                  id="reel-player"
                  src={downloadUrl}
                  controls
                  autoPlay={false}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              )}
            </div>
          </motion.div>

          {/* Info panel */}
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            style={{ display: 'flex', flexDirection: 'column', gap: 24 }}
          >
            <div>
              <span className="badge badge-success" style={{ marginBottom: 16 }}>✅ Ready to Publish</span>
              <h1 style={{ fontSize: '1.75rem', lineHeight: 1.3, marginBottom: 12 }}>
                {topic}
              </h1>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.7 }}>
                Your 60-second multilingual reel has been generated, subtitled, and includes the regulatory disclaimer.
              </p>
            </div>

            {/* Specs */}
            <div className="glass-card" style={{ padding: 24 }}>
              <h3 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 16 }}>
                Video Specs
              </h3>
              {[
                ['📐 Resolution', '1080 × 1920 (9:16)'],
                ['⏱️ Duration', '~64 seconds (60s + 4s disclaimer)'],
                ['🎨 Format', 'H.264 MP4, AAC audio'],
                ['📝 Subtitles', 'Burned-in, Devanagari compatible'],
                ['⚖️ Disclaimer', 'Appended at end'],
                ['📱 Platform', 'Instagram Reels, YouTube Shorts'],
              ].map(([label, value]) => (
                <div key={label} style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '10px 0',
                  borderBottom: '1px solid rgba(138,155,199,0.08)',
                }}>
                  <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>{label}</span>
                  <span style={{ color: 'var(--text-primary)', fontSize: '0.85rem', fontWeight: 500 }}>{value}</span>
                </div>
              ))}
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <a
                href={downloadUrl}
                download={`arthadrishti-${jobId?.slice(0, 8)}.mp4`}
                className="btn-gold"
                style={{ textAlign: 'center', padding: '16px', fontSize: '1rem' }}
              >
                ⬇️  Download MP4
              </a>
              <button
                onClick={() => router.push('/studio')}
                className="btn-ghost"
                style={{ padding: '16px' }}
              >
                🔄  Create Another Reel
              </button>
            </div>

            {/* Disclaimer reminder */}
            <div style={{
              padding: '16px',
              background: 'rgba(201,168,76,0.06)',
              border: '1px solid rgba(201,168,76,0.15)',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.8rem',
              color: 'var(--text-muted)',
              lineHeight: 1.6,
            }}>
              ⚖️ Disclaimer is included at the end of the video as required by SEBI and AMFI guidelines for mutual fund content.
            </div>
          </motion.div>
        </div>
      </div>
    </main>
  );
}
