'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';

const features = [
  {
    icon: '🧠',
    title: 'AI Script Generation',
    desc: 'Gemini writes a perfect 60-second script with 8 scenes — in Marathi, Hindi, or English.',
  },
  {
    icon: '🎙️',
    title: 'Multilingual TTS',
    desc: 'ElevenLabs generates high-fidelity regional voiceovers with natural Indian accents.',
  },
  {
    icon: '🎬',
    title: 'Image-to-Video',
    desc: 'Runway Gen-3 animates your reference photo into 8 consistent video clips.',
  },
  {
    icon: '👄',
    title: 'Lip-Sync',
    desc: 'SyncLabs maps Marathi & Hindi phonemes to mouth movements without distortion.',
  },
  {
    icon: '✂️',
    title: 'Auto Assembly',
    desc: 'FFmpeg stitches clips, burns subtitles, and appends regulatory disclaimers.',
  },
  {
    icon: '📱',
    title: '9:16 Ready',
    desc: 'Final output at 1080×1920 — optimised for Instagram Reels and YouTube Shorts.',
  },
];

const steps = [
  { num: '01', label: 'Upload a photo', desc: 'Your narrator reference image' },
  { num: '02', label: 'Pick a topic', desc: 'e.g. "Benefits of SIP"' },
  { num: '03', label: 'Review script', desc: 'Edit AI-generated scenes if needed' },
  { num: '04', label: 'Download reel', desc: 'Ready-to-post 60-second video' },
];

const fadeUp = {
  hidden: { opacity: 0, y: 32 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.08, duration: 0.5, ease: 'easeOut' },
  }),
};

export default function HomePage() {
  return (
    <main style={{ position: 'relative', zIndex: 1 }}>
      {/* ── Hero ── */}
      <section style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        padding: '120px 24px 80px',
      }}>
        {/* Badge */}
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4 }}
        >
          <span className="badge badge-active" style={{ marginBottom: '28px', display: 'inline-flex' }}>
            ✨ Powered by Gemini · ElevenLabs · Runway · SyncLabs
          </span>
        </motion.div>

        {/* Headline */}
        <motion.h1
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          style={{ fontSize: 'clamp(2.4rem, 6vw, 4.8rem)', lineHeight: 1.1, maxWidth: 900, marginBottom: 24 }}
        >
          <span className="text-gradient">अर्थदृष्टी</span>
          <br />
          <span style={{ color: 'var(--text-primary)' }}>Animated Reel Studio</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.25 }}
          style={{
            fontSize: '1.2rem',
            color: 'var(--text-secondary)',
            maxWidth: 640,
            lineHeight: 1.7,
            marginBottom: 48,
          }}
        >
          Turn a single reference photo + a topic into a <strong style={{ color: 'var(--text-primary)' }}>60-second multilingual financial education reel</strong> in minutes.
          No editing skills required.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.4 }}
          style={{ display: 'flex', gap: 16, flexWrap: 'wrap', justifyContent: 'center' }}
        >
          <Link href="/studio" className="btn-gold" style={{ fontSize: '1.05rem', padding: '16px 36px' }}>
            🎬  Open Reel Studio
          </Link>
          <a href="#how-it-works" className="btn-ghost">
            How it works ↓
          </a>
        </motion.div>

        {/* Floating phone mockup */}
        <motion.div
          initial={{ opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.55 }}
          className="animate-float"
          style={{ marginTop: 72 }}
        >
          <div className="video-frame-9-16" style={{ maxWidth: 220, margin: '0 auto' }}>
            <div style={{
              width: '100%', height: '100%',
              background: 'linear-gradient(160deg, var(--bg-elevated) 0%, var(--bg-surface) 100%)',
              display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center',
              gap: 16, padding: 24,
              minHeight: 390,
            }}>
              <div style={{ fontSize: 48 }}>🎬</div>
              <div style={{ width: '80%', height: 6, borderRadius: 3, background: 'linear-gradient(90deg, var(--brand-accent), var(--brand-glow))', opacity: 0.8 }} />
              <div style={{ width: '60%', height: 4, borderRadius: 2, background: 'rgba(201,168,76,0.3)' }} />
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                SIP जादू – 60 सेकंद
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* ── Features ── */}
      <section style={{ padding: '80px 24px', maxWidth: 1100, margin: '0 auto' }}>
        <motion.h2
          initial="hidden" whileInView="visible" viewport={{ once: true }}
          custom={0} variants={fadeUp}
          style={{ textAlign: 'center', fontSize: '2rem', marginBottom: 16 }}
        >
          Everything you need to go viral
        </motion.h2>
        <motion.p
          initial="hidden" whileInView="visible" viewport={{ once: true }}
          custom={1} variants={fadeUp}
          style={{ textAlign: 'center', color: 'var(--text-secondary)', marginBottom: 56 }}
        >
          A fully automated pipeline — from idea to publish-ready reel.
        </motion.p>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 20,
        }}>
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              className="glass-card"
              initial="hidden" whileInView="visible" viewport={{ once: true }}
              custom={i} variants={fadeUp}
              whileHover={{ scale: 1.02, transition: { duration: 0.2 } }}
              style={{ padding: 28 }}
            >
              <div style={{ fontSize: 32, marginBottom: 16 }}>{f.icon}</div>
              <h3 style={{ fontSize: '1.1rem', marginBottom: 8, color: 'var(--text-primary)' }}>{f.title}</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.6 }}>{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── How it works ── */}
      <section id="how-it-works" style={{ padding: '80px 24px', maxWidth: 900, margin: '0 auto' }}>
        <motion.h2
          initial="hidden" whileInView="visible" viewport={{ once: true }}
          custom={0} variants={fadeUp}
          style={{ textAlign: 'center', fontSize: '2rem', marginBottom: 56 }}
        >
          Create a reel in <span className="text-gold">4 steps</span>
        </motion.h2>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {steps.map((s, i) => (
            <motion.div
              key={s.num}
              className="glass-card"
              initial="hidden" whileInView="visible" viewport={{ once: true }}
              custom={i} variants={fadeUp}
              style={{
                padding: '24px 32px',
                display: 'flex',
                alignItems: 'center',
                gap: 24,
              }}
            >
              <span style={{
                fontSize: '2.5rem', fontWeight: 800,
                color: 'var(--brand-glow)', opacity: 0.6,
                minWidth: 64, fontVariantNumeric: 'tabular-nums',
              }}>
                {s.num}
              </span>
              <div>
                <h3 style={{ fontSize: '1.1rem', marginBottom: 4 }}>{s.label}</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{s.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── CTA ── */}
      <section style={{
        padding: '80px 24px',
        textAlign: 'center',
        maxWidth: 700,
        margin: '0 auto 80px',
      }}>
        <motion.div
          className="glass-card-elevated"
          initial="hidden" whileInView="visible" viewport={{ once: true }}
          custom={0} variants={fadeUp}
          style={{ padding: '56px 48px' }}
        >
          <h2 style={{ fontSize: '2rem', marginBottom: 16 }}>
            Start creating <span className="text-gradient">today's reel</span>
          </h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 36, lineHeight: 1.7 }}>
            Upload your photo, pick a topic, and let AI do the rest. Your audience is waiting.
          </p>
          <Link href="/studio" className="btn-gold" style={{ fontSize: '1.05rem', padding: '16px 40px' }}>
            🚀  Launch Studio
          </Link>
        </motion.div>
      </section>

      {/* ── Footer ── */}
      <footer style={{
        borderTop: '1px solid rgba(201,168,76,0.1)',
        padding: '32px 24px',
        textAlign: 'center',
        color: 'var(--text-muted)',
        fontSize: '0.85rem',
      }}>
        <p>© 2026 ArthaDrishti · All rights reserved</p>
        <p style={{ marginTop: 8 }}>
          Mutual Fund investments are subject to market risks. Read all scheme related documents carefully.
        </p>
      </footer>
    </main>
  );
}
