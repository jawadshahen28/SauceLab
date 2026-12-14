import { useLayoutEffect, useRef, useState } from 'react';
import { AssistantValidationError, resultingRecipe, compositionFingerprint, ingredientKey, validateRecipeProposal, type MixtureDraft, type RecipeProposal } from '@saucelab/shared';
import { useMixture, type RecipeApplicationErrorCode } from './mixtureContext';
import type { usePouring } from './usePouring';

export interface ApplicationStatus { phase: 'starting' | 'running' | 'cancelling' | 'complete' | 'cancelled' | 'failed'; accepted: number; total: number; error?: RecipeApplicationErrorCode }
type Job = { token: string; proposal: RecipeProposal; started: boolean; inFlight: boolean; expected: number; reported: number; cancelled: boolean };

/** Orchestrates existing pours. Browser-frame scheduling never commits ingredient quantities. */
export function useRecipeApplication(pouring: ReturnType<typeof usePouring>, mixing: { isActive: () => boolean }) {
  const context = useMixture();
  const latest = useRef({ context, pouring, mixing });
  const jobRef = useRef<Job | null>(null), playback = useRef<number | null>(null);
  const [status, setStatus] = useState<ApplicationStatus | null>(null);
  useLayoutEffect(() => { latest.current = { context, pouring, mixing }; });
  useLayoutEffect(() => {
    const stopRemaining = () => { const job = jobRef.current; if (job) job.cancelled = true; };
    const navigation = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!anchor || anchor.hasAttribute('download') || anchor.target && anchor.target !== '_self') return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname !== window.location.pathname) stopRemaining();
    };
    document.addEventListener('click', navigation, true); window.addEventListener('popstate', stopRemaining);
    window.addEventListener('beforeunload', stopRemaining); window.addEventListener('pagehide', stopRemaining);
    return () => {
    document.removeEventListener('click', navigation, true); window.removeEventListener('popstate', stopRemaining);
    window.removeEventListener('beforeunload', stopRemaining); window.removeEventListener('pagehide', stopRemaining);
    if (playback.current !== null) cancelAnimationFrame(playback.current);
    playback.current = null;
    const job = jobRef.current; jobRef.current = null;
    // Navigation stops only the remaining queue. Accepted grams and the undo checkpoint survive.
    if (job) latest.current.context.dispatch({ type: 'finishRecipe', token: job.token, cancelled: true });
    };
  }, []);

  function end(job: Job, phase: 'complete' | 'cancelled' | 'failed', error?: RecipeApplicationErrorCode) {
    if (jobRef.current !== job) return;
    const accepted = latest.current.context.recipeApplication?.accepted ?? job.expected;
    latest.current.context.dispatch({ type: 'finishRecipe', token: job.token, cancelled: phase !== 'complete' });
    jobRef.current = null; playback.current = null;
    setStatus({ phase, accepted, total: job.proposal.entries.length, ...(error ? { error } : {}) });
  }
  function tick(job: Job) {
    if (jobRef.current !== job) return;
    const current = latest.current, application = current.context.recipeApplication;
    const failed = current.context.applicationError;
    if (failed?.token === job.token) { if (!current.pouring.isActive()) end(job, 'failed', failed.code); else playback.current = requestAnimationFrame(() => tick(job)); return; }
    if (!application || application.token !== job.token) {
      if (job.started) { end(job, 'failed', 'changed'); return; }
      playback.current = requestAnimationFrame(() => tick(job)); return;
    }
    job.started = true;
    if (job.reported !== application.accepted) { job.reported = application.accepted; setStatus({ phase: job.cancelled ? 'cancelling' : 'running', accepted: application.accepted, total: application.total }); }
    if (current.pouring.isActive() || current.pouring.active) { playback.current = requestAnimationFrame(() => tick(job)); return; }
    if (job.inFlight) {
      if (application.accepted !== job.expected) { end(job, 'failed', 'changed'); return; }
      job.inFlight = false;
      setStatus({ phase: job.cancelled ? 'cancelling' : 'running', accepted: application.accepted, total: application.total });
      playback.current = requestAnimationFrame(() => tick(job)); return;
    }
    if (job.cancelled) { end(job, 'cancelled'); return; }
    if (application.accepted === application.total) { end(job, 'complete'); return; }
    if (!current.context.ready || current.mixing.isActive()) { end(job, 'failed', 'busy'); return; }
    const entry = job.proposal.entries[application.accepted]!;
    const ingredient = current.context.ingredients.find(item => item.key === ingredientKey(entry));
    if (!ingredient) { end(job, 'failed', 'unknownIngredient'); return; }
    // Set the synchronous guard before the existing controller invokes its one acceptance commit.
    job.inFlight = true; job.expected = application.accepted + 1;
    try {
      current.pouring.start(ingredient, entry.grams, current.context.history.present, () => current.context.dispatch({ type: 'add', ingredient, grams: entry.grams, applicationToken: job.token }));
    } catch { end(job, 'failed', 'invalidProposal'); return; }
    playback.current = requestAnimationFrame(() => tick(job));
  }
  function start(input: RecipeProposal, expectedDraft = latest.current.context.history.present as MixtureDraft) {
    const current = latest.current;
    if (jobRef.current || current.pouring.isActive() || current.mixing.isActive() || current.context.recipeApplication || !current.context.ready || current.context.guestConflict) return false;
    if (expectedDraft !== current.context.history.present) { setStatus({ phase: 'failed', accepted: 0, total: 0, error: 'changed' }); return false; }
    let proposal: RecipeProposal;
    try { proposal = validateRecipeProposal(input, new Set(current.context.ingredients.map(item => item.key))); }
    catch (error) { setStatus({ phase: 'failed', accepted: 0, total: 0, error: error instanceof AssistantValidationError ? error.code === 'unknownIngredient' ? 'unknownIngredient' : 'invalidProposal' : 'invalidProposal' }); return false; }
    if(proposal.operation==='additive'){
      if(!proposal.baseEntries||compositionFingerprint(proposal.baseEntries)!==compositionFingerprint(expectedDraft.entries)){setStatus({phase:'failed',accepted:0,total:0,error:'changed'});return false;}
      try{resultingRecipe(expectedDraft.entries,proposal.entries);}catch{setStatus({phase:'failed',accepted:0,total:0,error:'invalidProposal'});return false;}
    }
    const job: Job = { token: crypto.randomUUID(), proposal, started: false, inFlight: false, expected: 0, reported: -1, cancelled: false };
    jobRef.current = job;
    setStatus({ phase: 'starting', accepted: 0, total: proposal.entries.length });
    current.context.dispatch({ type: 'beginRecipe', operation:proposal.operation??'new-batch', token: job.token, entries: proposal.entries, expectedDraft: current.context.history.present });
    playback.current = requestAnimationFrame(() => tick(job)); return true;
  }
  function cancel() {
    const job = jobRef.current; if (!job) return; job.cancelled = true;
    setStatus({ phase: 'cancelling', accepted: latest.current.context.recipeApplication?.accepted ?? 0, total: job.proposal.entries.length });
  }
  return { status, start, cancel, busy: Boolean(status && ['starting', 'running', 'cancelling'].includes(status.phase)), isActive: () => Boolean(jobRef.current), dismiss: () => { if (!jobRef.current) setStatus(null); } };
}

