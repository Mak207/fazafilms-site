/** A camera overview of documented views. It does not represent process flow. */
export const OVERVIEW_STEPS = [
  { viewId: 'overview', title: 'КГПТО — общий вид', holdMs: 6200 },
  { viewId: 'cooling', title: 'Вентиляторные ячейки', holdMs: 6200 },
  { viewId: 'hydrogen', title: 'Группа производства водорода', holdMs: 7200 },
  { viewId: 'air', title: 'Группа азота и воздуха КИП', holdMs: 7200 },
];

export function createCameraTour({ steps, transitionMs = 1800, now = () => performance.now(),
  onStart = () => {}, onStep = () => {}, onPause = () => {},
  onResume = () => {}, onStop = () => {}, onChange = () => {} }) {
  let status = 'idle', stepIndex = -1, elapsed = 0, startedAt = 0;
  const snapshot = () => ({ status, stepIndex, stepCount: steps.length,
    title: steps[stepIndex]?.title || '', viewId: steps[stepIndex]?.viewId || null });
  const publish = () => onChange(snapshot());
  function beginStep(index) {
    stepIndex = index; elapsed = 0; startedAt = now();
    onStep(steps[index], { transitionMs });
    publish();
  }
  return {
    snapshot,
    play() {
      if (!steps.length) return false;
      onStart(); status = 'playing'; beginStep(0); return true;
    },
    pause() {
      if (status !== 'playing') return false;
      elapsed += now() - startedAt; status = 'paused'; onPause(); publish(); return true;
    },
    resume() {
      if (status !== 'paused') return false;
      status = 'playing'; startedAt = now(); onResume(); publish(); return true;
    },
    stop() {
      if (status === 'idle') return false;
      status = 'idle'; stepIndex = -1; elapsed = 0;
      onStop(); publish(); return true;
    },
    tick(time = now()) {
      if (status !== 'playing') return;
      if (elapsed + time - startedAt < transitionMs + steps[stepIndex].holdMs) return;
      if (stepIndex + 1 < steps.length) beginStep(stepIndex + 1);
      else { status = 'finished'; onStop(); publish(); }
    },
  };
}

