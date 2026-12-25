'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  ExternalLink,
  Layers,
  LayoutDashboard,
  Lightbulb,
  RotateCcw,
  Scale,
  Server,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  COMPARISON_ROWS,
  LEARNING_TRACKS,
  OFFICIAL_DOC_LINKS,
  SAMPLE_WORKFLOW_NODES,
  type Callout,
  type TrackId,
} from '../lib/learningData';
import ShuffleGridBrand from './ShuffleGridBrand';
import ThemeToggle from './ThemeToggle';
import { useShuffle } from '../lib/ShuffleContext';

const STORAGE_KEY = 'shufflegrid-learning-progress-v1';

type ProgressState = {
  track: TrackId;
  completedSteps: Record<string, boolean>;
  checkedItems: Record<string, boolean>;
};

const DEFAULT_PROGRESS: ProgressState = {
  track: 'cloud',
  completedSteps: {},
  checkedItems: {},
};

function TrackIcon({ icon, size = 19 }: { icon: 'cloud' | 'server' | 'layers'; size?: number }) {
  if (icon === 'cloud') return <Cloud size={size} />;
  if (icon === 'server') return <Server size={size} />;
  return <Layers size={size} />;
}

function CalloutIcon({ kind }: { kind: Callout['kind'] }) {
  if (kind === 'security') return <ShieldCheck size={17} />;
  if (kind === 'warning') return <AlertTriangle size={17} />;
  if (kind === 'troubleshoot') return <Wrench size={17} />;
  return <Lightbulb size={17} />;
}

function isTrackId(value: string | null): value is TrackId {
  return value === 'cloud' || value === 'onprem' || value === 'hybrid';
}

export default function GettingStartedGuide() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { connection } = useShuffle();

  const [mounted, setMounted] = useState(false);
  const [progress, setProgress] = useState<ProgressState>(DEFAULT_PROGRESS);
  const [stepIndex, setStepIndex] = useState(0);
  const [showCompare, setShowCompare] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string>(SAMPLE_WORKFLOW_NODES[0].id);

  useEffect(() => {
    setMounted(true);
    let loaded = DEFAULT_PROGRESS;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ProgressState>;
        loaded = {
          track: isTrackId(parsed.track ?? null) ? (parsed.track as TrackId) : 'cloud',
          completedSteps: parsed.completedSteps && typeof parsed.completedSteps === 'object' ? parsed.completedSteps : {},
          checkedItems: parsed.checkedItems && typeof parsed.checkedItems === 'object' ? parsed.checkedItems : {},
        };
      }
    } catch {
      loaded = DEFAULT_PROGRESS;
    }

    const queryTrack = searchParams.get('track');
    if (isTrackId(queryTrack)) {
      loaded = { ...loaded, track: queryTrack };
    }
    setProgress(loaded);
  }, [searchParams]);

  useEffect(() => {
    if (!mounted) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota errors
    }
  }, [mounted, progress]);

  const activeTrack = useMemo(
    () => LEARNING_TRACKS.find((item) => item.id === progress.track) ?? LEARNING_TRACKS[0],
    [progress.track],
  );

  const safeStepIndex = Math.min(stepIndex, activeTrack.steps.length - 1);
  const activeStep = activeTrack.steps[safeStepIndex];
  const stepKey = `${activeTrack.id}:${activeStep.id}`;
  const isStepComplete = Boolean(progress.completedSteps[stepKey]);

  const trackCompletion = useMemo(() => {
    const map: Record<TrackId, { done: number; total: number; pct: number }> = {
      cloud: { done: 0, total: 0, pct: 0 },
      onprem: { done: 0, total: 0, pct: 0 },
      hybrid: { done: 0, total: 0, pct: 0 },
    };
    for (const track of LEARNING_TRACKS) {
      const total = track.steps.length;
      const done = track.steps.filter((s) => Boolean(progress.completedSteps[`${track.id}:${s.id}`])).length;
      map[track.id] = { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
    }
    return map;
  }, [progress.completedSteps]);

  const activeStats = trackCompletion[activeTrack.id];
  const allStepsDone = activeStats.done === activeStats.total && activeStats.total > 0;
  const selectedNode =
    SAMPLE_WORKFLOW_NODES.find((node) => node.id === selectedNodeId) ?? SAMPLE_WORKFLOW_NODES[0];

  const selectTrack = (trackId: TrackId) => {
    setProgress((prev) => ({ ...prev, track: trackId }));
    setStepIndex(0);
    router.replace(`/learn?track=${trackId}`, { scroll: false });
  };

  const toggleCheckItem = (itemId: string) => {
    const fullItemKey = `${stepKey}:${itemId}`;
    setProgress((prev) => {
      const nextChecked = { ...prev.checkedItems, [fullItemKey]: !prev.checkedItems[fullItemKey] };
      const allChecked = activeStep.checklist.every((c) => Boolean(nextChecked[`${stepKey}:${c.id}`]));
      const nextCompleted = allChecked
        ? { ...prev.completedSteps, [stepKey]: true }
        : prev.completedSteps;
      return { ...prev, checkedItems: nextChecked, completedSteps: nextCompleted };
    });
  };

  const toggleStepComplete = (key: string) => {
    setProgress((prev) => ({
      ...prev,
      completedSteps: {
        ...prev.completedSteps,
        [key]: !prev.completedSteps[key],
      },
    }));
  };

  const markCompleteAndNext = () => {
    setProgress((prev) => ({
      ...prev,
      completedSteps: {
        ...prev.completedSteps,
        [stepKey]: true,
      },
    }));
    if (safeStepIndex < activeTrack.steps.length - 1) {
      setStepIndex(safeStepIndex + 1);
      if (typeof window !== 'undefined') {
        const el = document.getElementById('sg-step-workspace');
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  const resetCurrentTrack = () => {
    setProgress((prev) => {
      const nextCompleted = { ...prev.completedSteps };
      const nextChecked = { ...prev.checkedItems };
      const prefix = `${activeTrack.id}:`;
      for (const k of Object.keys(nextCompleted)) {
        if (k.startsWith(prefix)) delete nextCompleted[k];
      }
      for (const k of Object.keys(nextChecked)) {
        if (k.startsWith(prefix)) delete nextChecked[k];
      }
      return { ...prev, completedSteps: nextCompleted, checkedItems: nextChecked };
    });
    setStepIndex(0);
  };

  const copyCode = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((current) => (current === key ? null : current)), 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  return (
    <div className="sg-learn-shell">
      <header className="sg-learn-header">
        <div className="sg-learn-header-left">
          <Link href="/" className="sg-learn-brand-link" aria-label="ShuffleGrid home">
            <ShuffleGridBrand size={30} />
          </Link>
          <span className="sg-learn-pill-badge">
            <BookOpen size={11} /> PUBLIC SHUFFLE GUIDE
          </span>
        </div>
        <div className="sg-learn-header-right">
          <ThemeToggle />
          <a
            href="https://shuffler.io/docs"
            target="_blank"
            rel="noreferrer"
            className="sg-learn-header-link"
          >
            <ExternalLink size={14} /> <span>Official docs</span>
          </a>
          <Link
            href={connection ? '/app/overview' : '/connect-shuffle'}
            className="sg-learn-header-cta"
          >
            {connection ? <LayoutDashboard size={14} /> : <Sparkles size={14} />}
            {connection ? 'Open console' : 'Connect Shuffle'}
          </Link>
        </div>
      </header>

      <main className="sg-learn-container">
        {/* Hero */}
        <section className="sg-learn-hero">
          <div className="sg-learn-hero-top">
            <div className="sg-learn-hero-copy">
              <div className="sg-learn-eyebrow">
                <Sparkles size={12} /> STEP-BY-STEP SHUFFLE ONBOARDING · NO LOGIN REQUIRED
              </div>
              <h1>
                Go from zero to your<br />
                <em>first Shuffle workflow.</em>
              </h1>
              <p>
                Pick how you want to run Shuffle—Cloud, On-Premises, or Hybrid—and follow a clear,
                interactive checklist based on the official documentation at shuffler.io/docs.
                Progress saves automatically in your browser.
              </p>
            </div>
            <div className="sg-learn-hero-stats">
              <div className="sg-learn-stat-box">
                <small>Tracks</small>
                <b>3</b>
              </div>
              <div className="sg-learn-stat-box">
                <small>Active track</small>
                <b>
                  {activeStats.done}/{activeStats.total}
                </b>
              </div>
              <div className="sg-learn-stat-box">
                <small>Completed</small>
                <b>{activeStats.pct}%</b>
              </div>
            </div>
          </div>
        </section>

        {/* Step 1: Track Picker */}
        <section className="sg-track-section" aria-label="Choose deployment track">
          <div className="sg-section-bar">
            <h2>
              <span className="sg-section-num">1</span> Choose how you want to deploy Shuffle
            </h2>
            <button
              type="button"
              className="sg-compare-btn"
              onClick={() => setShowCompare((open) => !open)}
              aria-expanded={showCompare}
            >
              <Scale size={14} />
              {showCompare ? 'Hide comparison' : 'Compare Cloud vs On-Prem vs Hybrid'}
            </button>
          </div>

          <div className="sg-track-grid">
            {LEARNING_TRACKS.map((track) => {
              const isActive = track.id === activeTrack.id;
              const stats = trackCompletion[track.id];
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => selectTrack(track.id)}
                  className={`sg-track-card ${isActive ? 'is-active' : ''}`}
                  aria-pressed={isActive}
                >
                  <div className="sg-track-card-top">
                    <span className="sg-track-icon">
                      <TrackIcon icon={track.icon} />
                    </span>
                    <span className="sg-track-badge">{track.badge}</span>
                  </div>
                  <h3>{track.name}</h3>
                  <p>{track.tagline}</p>
                  <ul className="sg-track-highlights">
                    {track.highlights.map((item) => (
                      <li key={item}>
                        <CheckCircle2 size={13} />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="sg-track-progress-line" aria-hidden="true">
                    <i style={{ width: `${stats.pct}%` }} />
                  </div>
                  <div className="sg-track-meta">
                    <span>
                      {track.steps.length} steps · {track.estimatedTime} · {track.difficulty}
                    </span>
                    <strong>
                      {stats.done === stats.total && stats.total > 0 ? (
                        <>
                          <Check size={12} /> Complete
                        </>
                      ) : isActive ? (
                        'Selected'
                      ) : (
                        <>
                          Start <ArrowRight size={12} />
                        </>
                      )}
                    </strong>
                  </div>
                </button>
              );
            })}
          </div>

          {showCompare && (
            <div className="sg-compare-panel" role="region" aria-label="Deployment comparison table">
              <table className="sg-compare-table">
                <thead>
                  <tr>
                    <th>Criteria</th>
                    <th>Shuffle Cloud</th>
                    <th>On-Premises (Docker)</th>
                    <th>Hybrid (Cloud + Orborus)</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature}>
                      <td>{row.feature}</td>
                      <td>{row.cloud}</td>
                      <td>{row.onprem}</td>
                      <td>{row.hybrid}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Step 2: Interactive Guide */}
        <section id="sg-step-workspace" aria-label="Step-by-step walkthrough">
          <div className="sg-section-bar">
            <h2>
              <span className="sg-section-num">2</span> Follow the {activeTrack.name} steps
            </h2>
          </div>

          <div className="sg-guide-layout">
            {/* Sidebar Stepper */}
            <aside className="sg-step-rail" aria-label="Track steps">
              <div className="sg-rail-head">
                <div>
                  <small>{activeTrack.badge}</small>
                  <b>{activeTrack.name}</b>
                </div>
                <button
                  type="button"
                  className="sg-reset-btn"
                  onClick={resetCurrentTrack}
                  title="Reset progress for this track"
                >
                  <RotateCcw size={12} /> Reset
                </button>
              </div>

              <div className="sg-rail-progress">
                <div className="sg-rail-progress-meta">
                  <span>
                    {activeStats.done} of {activeStats.total} done
                  </span>
                  <b>{activeStats.pct}%</b>
                </div>
                <div className="sg-progress-track">
                  <i style={{ width: `${activeStats.pct}%` }} />
                </div>
              </div>

              <div className="sg-step-list">
                {activeTrack.steps.map((step, idx) => {
                  const key = `${activeTrack.id}:${step.id}`;
                  const done = Boolean(progress.completedSteps[key]);
                  const current = idx === safeStepIndex;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => setStepIndex(idx)}
                      className={`sg-step-nav-btn ${current ? 'is-current' : ''} ${done ? 'is-done' : ''}`}
                    >
                      <span className="sg-step-index">{done ? <Check size={13} /> : idx + 1}</span>
                      <span className="sg-step-nav-text">
                        <b>{step.shortTitle}</b>
                        <small>
                          {step.phase} · {step.duration}
                        </small>
                      </span>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Step Details */}
            <div className="sg-step-stage">
              <article className="sg-step-card">
                <div className="sg-step-header">
                  <div className="sg-step-badges">
                    <span className="sg-phase-pill">
                      STEP {safeStepIndex + 1} OF {activeTrack.steps.length} · {activeStep.phase}
                    </span>
                    <span className="sg-meta-pill">
                      <Clock size={12} /> {activeStep.duration}
                    </span>
                    <a
                      href={activeStep.docUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="sg-doc-link"
                    >
                      {activeStep.docLabel} <ExternalLink size={12} />
                    </a>
                  </div>
                  <h2>{activeStep.title}</h2>
                  <p>{activeStep.summary}</p>
                </div>

                {/* Checklist */}
                <div className="sg-checklist-block">
                  <h3>
                    <span>Tasks for this step</span>
                    <span>
                      {
                        activeStep.checklist.filter((c) =>
                          Boolean(progress.checkedItems[`${stepKey}:${c.id}`]),
                        ).length
                      }
                      /{activeStep.checklist.length} checked
                    </span>
                  </h3>
                  <div className="sg-checklist">
                    {activeStep.checklist.map((item) => {
                      const itemKey = `${stepKey}:${item.id}`;
                      const checked = Boolean(progress.checkedItems[itemKey]);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleCheckItem(item.id)}
                          className={`sg-check-item ${checked ? 'is-checked' : ''}`}
                          aria-pressed={checked}
                        >
                          <span className="sg-checkbox">
                            <Check size={13} strokeWidth={3} />
                          </span>
                          <span className="sg-check-copy">
                            <b>{item.label}</b>
                            {item.detail && <small>{item.detail}</small>}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Interactive Workflow Builder Preview */}
                {activeStep.showWorkflowBuilder && (
                  <div className="sg-builder-box">
                    <div className="sg-builder-head">
                      <div>
                        <b>Interactive Workflow Anatomy</b>
                        <br />
                        <small>Click any node below to see how data flows from trigger to result.</small>
                      </div>
                    </div>

                    <div className="sg-builder-canvas" role="tablist" aria-label="Sample workflow nodes">
                      {SAMPLE_WORKFLOW_NODES.map((node, idx) => {
                        const selected = node.id === selectedNode.id;
                        return (
                          <button
                            key={node.id}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            onClick={() => setSelectedNodeId(node.id)}
                            className={`sg-canvas-node kind-${node.kind} ${selected ? 'is-selected' : ''}`}
                          >
                            <span className="sg-node-kind">{node.badge}</span>
                            <strong>{node.title}</strong>
                            <span>{node.subtitle}</span>
                            {idx < SAMPLE_WORKFLOW_NODES.length - 1 && (
                              <ArrowRight size={15} className="sg-node-arrow" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="sg-builder-inspector" role="tabpanel">
                      <p>{selectedNode.description}</p>
                      <div className="sg-inspector-grid">
                        <div className="sg-inspector-pane">
                          <small>Example configuration</small>
                          <pre>{selectedNode.sampleConfig}</pre>
                        </div>
                        <div className="sg-inspector-pane">
                          <small>Output preview</small>
                          <pre>{selectedNode.outputPreview}</pre>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Code Blocks */}
                {activeStep.codeBlocks && activeStep.codeBlocks.length > 0 && (
                  <div className="sg-code-stack">
                    {activeStep.codeBlocks.map((block, idx) => {
                      const cKey = `${stepKey}:code:${idx}`;
                      const isCopied = copiedKey === cKey;
                      return (
                        <div className="sg-code-card" key={cKey}>
                          <div className="sg-code-head">
                            <span className="sg-code-label">
                              {block.label}
                              <span className="sg-code-lang">{block.language}</span>
                            </span>
                            <button
                              type="button"
                              className={`sg-copy-btn ${isCopied ? 'is-copied' : ''}`}
                              onClick={() => void copyCode(cKey, block.code)}
                            >
                              {isCopied ? <Check size={12} /> : <Copy size={12} />}
                              {isCopied ? 'Copied' : 'Copy'}
                            </button>
                          </div>
                          <pre>
                            <code>{block.code}</code>
                          </pre>
                          {block.note && <div className="sg-code-note">{block.note}</div>}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Callouts */}
                {activeStep.callouts && activeStep.callouts.length > 0 && (
                  <div className="sg-code-stack">
                    {activeStep.callouts.map((callout, idx) => (
                      <div className={`sg-callout kind-${callout.kind}`} key={`${stepKey}:callout:${idx}`}>
                        <span className="sg-callout-icon">
                          <CalloutIcon kind={callout.kind} />
                        </span>
                        <div>
                          <b>{callout.title}</b>
                          <p>{callout.body}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Navigation Footer */}
                <div className="sg-step-footer">
                  <button
                    type="button"
                    className="sg-nav-btn"
                    disabled={safeStepIndex === 0}
                    onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                  >
                    <ArrowLeft size={14} /> Previous
                  </button>

                  <div className="sg-step-footer-right">
                    <button
                      type="button"
                      className={`sg-nav-btn is-complete-toggle ${isStepComplete ? 'is-done' : ''}`}
                      onClick={() => toggleStepComplete(stepKey)}
                    >
                      <CheckCircle2 size={14} />
                      {isStepComplete ? 'Completed' : 'Mark complete'}
                    </button>

                    {safeStepIndex < activeTrack.steps.length - 1 ? (
                      <button
                        type="button"
                        className="sg-nav-btn is-primary"
                        onClick={markCompleteAndNext}
                      >
                        Done & next step <ArrowRight size={14} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="sg-nav-btn is-primary"
                        onClick={markCompleteAndNext}
                      >
                        <Check size={14} /> Finish track
                      </button>
                    )}
                  </div>
                </div>
              </article>

              {/* Celebration / Next steps */}
              {(allStepsDone || activeStep.showFinishChecklist) && (
                <section className="sg-finish-banner" aria-label="Next steps">
                  <h3>
                    <Sparkles size={18} color="#ff9a62" />
                    {allStepsDone
                      ? `You completed the ${activeTrack.name} track!`
                      : 'Ready to go further after your first workflow?'}
                  </h3>
                  <p>
                    {allStepsDone
                      ? 'Your Shuffle environment is set up and you have built and tested your first workflow. Connect your API key to ShuffleGrid to visualize executions, monitor health, and estimate app runs.'
                      : 'Once your test payload returns FINISHED inside Shuffle, connect ShuffleGrid to track runs visually or explore AI Agents in workflows.'}
                  </p>
                  <div className="sg-finish-actions">
                    <Link
                      href={connection ? '/app/overview' : '/connect-shuffle'}
                      className="sg-nav-btn is-primary"
                    >
                      {connection ? 'Open ShuffleGrid overview' : 'Connect ShuffleGrid'}
                      <ArrowRight size={14} />
                    </Link>
                    <a
                      href="https://shuffler.io/workflows"
                      target="_blank"
                      rel="noreferrer"
                      className="sg-nav-btn"
                    >
                      Open Shuffle Cloud <ExternalLink size={13} />
                    </a>
                    <a
                      href="https://shuffler.io/docs/AI"
                      target="_blank"
                      rel="noreferrer"
                      className="sg-nav-btn"
                    >
                      Explore Shuffle AI docs <ExternalLink size={13} />
                    </a>
                  </div>
                </section>
              )}
            </div>
          </div>
        </section>

        {/* Official Documentation Map */}
        <section className="sg-docs-section" aria-label="Official Shuffle documentation links">
          <div className="sg-section-bar">
            <h2>
              <BookOpen size={16} color="#ff9a62" /> Official Shuffle Documentation Reference
            </h2>
          </div>
          <div className="sg-docs-grid">
            {OFFICIAL_DOC_LINKS.map((doc) => (
              <a
                key={doc.href}
                href={doc.href}
                target="_blank"
                rel="noreferrer"
                className="sg-docs-tile"
              >
                <div>
                  <b>{doc.label}</b>
                  <small>{doc.description}</small>
                </div>
                <ExternalLink size={14} />
              </a>
            ))}
          </div>
        </section>
      </main>

      <footer className="sg-learn-footer">
        <span>
          Built by ShuffleGrid · Content aligned with{' '}
          <a href="https://shuffler.io/docs" target="_blank" rel="noreferrer">
            shuffler.io/docs
          </a>
        </span>
        <span>Progress is stored locally in your browser. No account or API key required.</span>
      </footer>
    </div>
  );
}
