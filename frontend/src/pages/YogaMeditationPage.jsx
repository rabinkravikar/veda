import React, { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import KnowledgeModulePage from './KnowledgeModulePage.jsx';

const YOGA_TOPICS = [
  'Patanjali Yoga Sutras', 'Ashtanga Yoga', 'Yama', 'Niyama', 'Asana', 'Pranayama',
  'Pratyahara', 'Dharana', 'Dhyana', 'Samadhi', 'Hatha Yoga', 'Asanas',
  'Mudras', 'Bandhas', 'Mantra Sadhana', 'Upanishadic contemplation',
];

function SilentPracticeTimer() {
  const [secondsLeft, setSecondsLeft] = useState(600);
  const [running, setRunning] = useState(false);
  useEffect(() => {
    if (!running) return undefined;
    const id = window.setInterval(() => setSecondsLeft((seconds) => {
      if (seconds <= 1) { setRunning(false); return 0; }
      return seconds - 1;
    }), 1000);
    return () => window.clearInterval(id);
  }, [running]);
  const time = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`;
  return <section className="sacred-manuscript-card mb-8 flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between" aria-label="Silent practice timer">
    <div><h2 className="font-sacred text-xl font-bold text-maroon-900">Quiet practice timer</h2><p className="mt-1 max-w-2xl text-sm leading-relaxed text-earth-700">A simple ten-minute timer with no prescribed breathing pattern, posture, mantra or therapeutic claim. Choose only a practice appropriate to your training and tradition.</p></div>
    <div className="flex items-center gap-3"><output aria-live="polite" className="rounded-xl bg-maroon-950 px-4 py-2 font-mono text-2xl font-bold text-gold-300">{time}</output><button type="button" onClick={() => setRunning((value) => !value)} aria-label={running ? 'Pause timer' : 'Start timer'} className="rounded-xl bg-maroon-800 p-3 text-white hover:bg-saffron-600">{running ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}</button><button type="button" onClick={() => { setRunning(false); setSecondsLeft(600); }} aria-label="Reset timer" className="rounded-xl border border-gold-500/40 p-3 text-maroon-900"><RotateCcw className="h-5 w-5" /></button></div>
  </section>;
}

export default function YogaMeditationPage() {
  return <>
    <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8"><SilentPracticeTimer /></div>
    <KnowledgeModulePage
      eyebrow="Yoga & Dhyana"
      title="Yoga and Meditation Knowledge Platform"
      subtitle="Search reviewed entries for Patanjali Yoga, Hatha Yoga, asana, pranayama, meditation, mantra practice and Upanishadic contemplation."
      moduleType="yoga_meditation"
      topics={YOGA_TOPICS}
      notice="Every published entry can include its introduction, detailed explanation, instructions, Sanskrit terms, benefits and limitations, precautions, references, and media/course references. Benefits are not medical claims. Stop and seek qualified guidance if a practice causes discomfort; do not treat this library as individualized medical advice. Course progress is stored to your account when signed in, or in this browser when signed out. Media playback and uploads are not configured."
    />
  </>;
}
