import type { Metadata } from 'next';
import { Suspense } from 'react';
import GettingStartedGuide from '../../components/GettingStartedGuide';
import './learn.css';

export const metadata: Metadata = {
  title: 'Learn Shuffle — Interactive Cloud, On-Prem & Hybrid Guide | ShuffleGrid',
  description:
    'Public step-by-step onboarding guide for Shuffle (shuffler.io). Choose Cloud, On-Premises, or Hybrid and build your first automated workflow.',
};

export default function LearnPage() {
  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: '100vh',
            display: 'grid',
            placeItems: 'center',
            background: 'var(--paper)',
            color: 'var(--muted)',
          }}
        >
          Loading Shuffle learning guide…
        </div>
      }
    >
      <GettingStartedGuide />
    </Suspense>
  );
}
