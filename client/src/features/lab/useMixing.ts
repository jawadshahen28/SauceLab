import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { compositionFingerprint, type MixtureDraft } from '@saucelab/shared';
import { ManualStirrer, MixingController, MIX_DURATION, mixFrame, type MixingMode, type MixingOperation, type MixingPresentation } from './mixing';

export function useMixing(draft: MixtureDraft, commit: (operation: MixingOperation) => void, blocked: () => boolean) {
  const reduced = Boolean(useReducedMotion());
  const controller = useRef(new MixingController());
  const playback = useRef<number | null>(null);
  const manual = useRef(new ManualStirrer());
  const presentation = useRef<MixingPresentation | null>(null);
  const [frame, setFrame] = useState<MixingPresentation | null>(null);
  const fingerprint = useMemo(() => compositionFingerprint(draft.entries), [draft.entries]);
  const latest = useRef({ draft, fingerprint, commit });
  useEffect(() => { latest.current = { draft, fingerprint, commit }; }, [draft, fingerprint, commit]);
  function stopPlayback() { if (playback.current !== null) cancelAnimationFrame(playback.current); playback.current = null; }
  function publish(value: MixingPresentation | null) { presentation.current = value; setFrame(value); }
  function complete(operation: MixingOperation) {
    if(controller.current.operation?.id!==operation.id)return;
    stopPlayback();
    try {
      controller.current.finish(operation.id, (accepted) => {
        if (latest.current.draft.id === accepted.draftId && latest.current.fingerprint === accepted.composition) latest.current.commit(accepted);
      });
    } finally { publish({ operation, progress: 1, angle: presentation.current?.angle ?? 0 }); }
  }
  function animate(operation: MixingOperation, from: number, to: number, duration: number, angleOffset = 0) {
    stopPlayback(); let started: number | null = null;
    const update = (timestamp: number) => {
      if (controller.current.operation?.id !== operation.id) return;
      started ??= timestamp;
      const progress = from + (to - from) * Math.min(1, (timestamp - started) / duration);
      publish({ operation, progress, angle: mixFrame(progress).angle + angleOffset });
      if (progress >= to) { playback.current = null; if (to === 1) complete(operation); }
      else playback.current = requestAnimationFrame(update);
    };
    playback.current = requestAnimationFrame(update);
  }
  function cancel() {
    const operation = controller.current.operation;
    if (!operation) return;
    stopPlayback(); controller.current.cancel(operation.id); manual.current.release(); publish(null);
  }
  useEffect(() => {
    const operation = controller.current.operation;
    if (operation && (operation.draftId !== draft.id || operation.composition !== fingerprint)) {
      if (playback.current !== null) cancelAnimationFrame(playback.current);
      playback.current = null; controller.current.cancel(operation.id);
      // External draft/scope replacement aborts presentation without committing.
      presentation.current = null;
    }
  }, [draft.id, fingerprint]);
  useLayoutEffect(() => () => {
    if (playback.current !== null) cancelAnimationFrame(playback.current);
    playback.current = null;
    const operation = controller.current.operation;
    if (operation) controller.current.cancel(operation.id);
  }, []);
  function start(mode: MixingMode) {
    if (blocked()) return;
    const operation = controller.current.accept(draft, reduced ? 'automatic' : mode);
    if (!operation) return;
    manual.current = new ManualStirrer();
    publish({ operation, progress: 0, angle: -Math.PI / 2 });
    animate(operation, 0, operation.mode === 'manual' ? .16 : 1, reduced ? 120 : operation.mode === 'manual' ? 450 : MIX_DURATION);
  }
  function pointer(x: number, y: number, beginning = false) {
    const operation = controller.current.operation, current = presentation.current;
    if (!operation || operation.mode !== 'manual' || !current || current.progress < .16 || current.progress >= .82) return;
    if (beginning) manual.current.release();
    const amount = manual.current.move(x, y);
    if (amount >= 1) { animate(operation, .82, 1, 720, manual.current.angle - mixFrame(.82).angle); return; }
    if (playback.current === null) playback.current = requestAnimationFrame(() => {
      playback.current = null;
      if (controller.current.operation?.id === operation.id) publish({ operation, progress: .16 + .66 * manual.current.progress, angle: manual.current.angle });
    });
  }
  function automatic() {
    const operation = controller.current.operation, current = presentation.current;
    if (!operation || !current) return;
    const next = { ...operation, mode: 'automatic' as const };
    controller.current.operation = next;
    animate(next, current.progress, 1, reduced ? 120 : Math.max(400, MIX_DURATION * (1 - current.progress)), current.angle - mixFrame(current.progress).angle);
  }
  const current = frame && frame.operation.draftId === draft.id && frame.operation.composition === fingerprint ? frame : null;
  // Discard stale render state as well as playback, so undo cannot resurrect an aborted lock.
  if (frame && !current) setFrame(null);
  return { frame: current, active: Boolean(current && current.progress < 1), reduced, start, cancel, automatic,
    phase: current ? mixFrame(current.progress).phase : 'idle', isActive: () => Boolean(controller.current.operation),
    finish() { const operation = controller.current.operation; if (operation) complete(operation); }, pointer, release() { manual.current.release(); } };
}
