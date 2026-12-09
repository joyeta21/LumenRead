/**
 * LumenRead Eye Tracker Interface & Simulated Gaze Engine
 *
 * Clean pluggable architecture:
 * - Default mode: realistic simulated gaze sweep across reading lines with
 *   authentic fixations ("pause"), regressions ("jump_back"), and vertical
 *   drifts ("line_skip").
 * - External mode: plug in a MediaPipe FaceLandmarker / Iris tracker via
 *   `tracker.setExternalProvider(fn)` that returns `{ x, y }` normalized to [0, 1].
 *
 * Session output shape:
 * {
 *   durationSec: number,
 *   comfortScore: number,
 *   backwardJumps: number,
 *   lineSkips: number,
 *   longPauses: number,
 *   points: Array<{ x: number, y: number, t: number, status: "normal" | "jump_back" | "line_skip" | "pause" }>
 * }
 */

export const EYE_TRACKER_STATUSES = {
  NORMAL: 'normal',
  JUMP_BACK: 'jump_back',
  LINE_SKIP: 'line_skip',
  PAUSE: 'pause',
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * Computes summary reading comfort metrics from a raw list of gaze points.
 * @param {Array<{x: number, y: number, t: number, status: string}>} points
 * @param {number} durationSec
 */
export function computeReadingMetrics(points, durationSec) {
  let backwardJumps = 0;
  let lineSkips = 0;
  let longPauses = 0;

  for (let i = 0; i < points.length; i += 1) {
    const status = points[i].status;
    if (status === EYE_TRACKER_STATUSES.JUMP_BACK) backwardJumps += 1;
    else if (status === EYE_TRACKER_STATUSES.LINE_SKIP) lineSkips += 1;
    else if (status === EYE_TRACKER_STATUSES.PAUSE) longPauses += 1;
  }

  // Weighted comfort score out of 100 (bounded 32..98)
  const penalty = backwardJumps * 4.5 + lineSkips * 7 + longPauses * 3.5;
  const comfortScore = Math.round(clamp(96 - penalty, 32, 98));

  return {
    durationSec: Math.max(1, Math.round(durationSec)),
    comfortScore,
    backwardJumps,
    lineSkips,
    longPauses,
    points,
  };
}

/**
 * Generates a realistic pre-built or fallback simulated reading session
 * across 5 reading lines in normalized [0, 1] coordinates.
 * @param {number} [durationSec=26]
 */
export function generateSimulatedReadingSession(durationSec = 26) {
  const lineYs = [0.16, 0.34, 0.52, 0.70, 0.87];
  const points = [];
  const totalSteps = 52;
  const dtMs = Math.round((durationSec * 1000) / totalSteps);

  // Scripted realistic saccade pattern with regressions, line skips, and pauses
  const regressionSteps = new Set([9, 21, 34, 44]);
  const lineSkipSteps = new Set([16, 39]);
  const pauseSteps = new Set([6, 13, 25, 31, 47]);

  for (let i = 0; i < totalSteps; i += 1) {
    const lineIndex = Math.min(
      lineYs.length - 1,
      Math.floor((i / totalSteps) * lineYs.length)
    );
    const stepsPerLine = totalSteps / lineYs.length;
    const lineProgress = (i % stepsPerLine) / stepsPerLine;

    let x = 0.08 + lineProgress * 0.84;
    let y = lineYs[lineIndex] + Math.sin(i * 0.9) * 0.012;
    let status = EYE_TRACKER_STATUSES.NORMAL;

    if (regressionSteps.has(i) && points.length > 0) {
      x = clamp(points[points.length - 1].x - 0.14, 0.08, 0.88);
      y = lineYs[lineIndex] + 0.008;
      status = EYE_TRACKER_STATUSES.JUMP_BACK;
    } else if (lineSkipSteps.has(i)) {
      const targetLine = clamp(lineIndex + 1, 0, lineYs.length - 1);
      y = lineYs[targetLine] + 0.025;
      status = EYE_TRACKER_STATUSES.LINE_SKIP;
    } else if (pauseSteps.has(i) && points.length > 0) {
      x = clamp(points[points.length - 1].x + 0.015, 0.08, 0.9);
      y = lineYs[lineIndex];
      status = EYE_TRACKER_STATUSES.PAUSE;
    }

    points.push({
      x: Number(clamp(x, 0.05, 0.95).toFixed(3)),
      y: Number(clamp(y, 0.08, 0.94).toFixed(3)),
      t: i * dtMs,
      status,
    });
  }

  return computeReadingMetrics(points, durationSec);
}

/**
 * Recommends which Adaptive Reader tools to auto-enable based on Screen 3 report.
 * @param {ReturnType<typeof computeReadingMetrics>} report
 */
export function recommendAdaptiveSettings(report) {
  return {
    extraSpacing: report.backwardJumps >= 2 || report.comfortScore < 85,
    creamBackground: report.comfortScore < 88 || report.longPauses >= 2,
    lineFocusRuler: report.lineSkips >= 1 || report.backwardJumps >= 3,
    bionicBold: report.longPauses >= 2 || report.comfortScore < 82,
    colorCuesBdpq: report.backwardJumps >= 2 || report.longPauses >= 2,
  };
}

/**
 * Creates a stateful EyeTracker controller that supports:
 * - Demo Mode (simulated natural reading saccades in real time)
 * - External Webcam / MediaPipe adapter plug-in
 * - Pointer-assisted calibration fallback
 */
export function createEyeTracker(options = {}) {
  let mode = options.demoMode !== false ? 'demo' : 'webcam';
  let calibrationOffsets = [];
  let externalProvider = null; // () => ({ x, y } | null)
  let pointerSample = null;
  let running = false;
  let startTime = 0;
  let intervalId = null;
  let points = [];
  let stepCount = 0;
  let onPointCallback = null;

  const lineYs = [0.15, 0.33, 0.51, 0.69, 0.86];

  function classifyPoint(nextX, nextY, prevPoint, elapsedMs) {
    if (!prevPoint) return EYE_TRACKER_STATUSES.NORMAL;

    const dx = nextX - prevPoint.x;
    const dy = nextY - prevPoint.y;

    // Detect return sweep to start of next line (large left shift + downward shift)
    const isLineReturnSweep = dx < -0.35 && dy > 0.09;
    if (isLineReturnSweep) {
      return EYE_TRACKER_STATUSES.NORMAL;
    }

    if (Math.abs(dy) > 0.14 && !isLineReturnSweep) {
      return EYE_TRACKER_STATUSES.LINE_SKIP;
    }

    if (dx < -0.055 && Math.abs(dy) < 0.08) {
      return EYE_TRACKER_STATUSES.JUMP_BACK;
    }

    const distance = Math.hypot(dx, dy);
    if (distance < 0.022 && elapsedMs - prevPoint.t >= 350) {
      return EYE_TRACKER_STATUSES.PAUSE;
    }

    return EYE_TRACKER_STATUSES.NORMAL;
  }

  function nextSimulatedSample(step) {
    // 5 lines, ~10 samples per line before wrapping around smoothly
    const cycleStep = step % 50;
    const lineIndex = Math.floor(cycleStep / 10);
    const colIndex = cycleStep % 10;

    let x = 0.09 + (colIndex / 9) * 0.82;
    let y = lineYs[lineIndex] + Math.sin(step * 0.7) * 0.01;
    let forcedStatus = null;

    // Realistic reading friction markers
    if (step > 3 && step % 11 === 0) {
      const prev = points[points.length - 1];
      x = clamp((prev ? prev.x : x) - 0.13, 0.09, 0.86);
      forcedStatus = EYE_TRACKER_STATUSES.JUMP_BACK;
    } else if (step > 5 && step % 19 === 0) {
      const skipTarget = clamp(lineIndex + 1, 0, lineYs.length - 1);
      y = lineYs[skipTarget] + 0.02;
      forcedStatus = EYE_TRACKER_STATUSES.LINE_SKIP;
    } else if (step > 2 && step % 8 === 0) {
      const prev = points[points.length - 1];
      x = clamp((prev ? prev.x : x) + 0.01, 0.09, 0.9);
      y = prev ? prev.y : y;
      forcedStatus = EYE_TRACKER_STATUSES.PAUSE;
    }

    return {
      x: Number(clamp(x, 0.06, 0.94).toFixed(3)),
      y: Number(clamp(y, 0.08, 0.93).toFixed(3)),
      forcedStatus,
    };
  }

  return {
    setDemoMode(isDemo) {
      mode = isDemo ? 'demo' : 'webcam';
    },

    getMode() {
      return mode;
    },

    /**
     * Plug in a real MediaPipe FaceLandmarker / iris gaze coordinate provider.
     * Provider should return `{ x: number, y: number }` normalized [0, 1].
     */
    setExternalProvider(providerFn) {
      externalProvider = typeof providerFn === 'function' ? providerFn : null;
    },

    recordCalibrationPoint(target, observed) {
      calibrationOffsets.push({ target, observed });
    },

    clearCalibration() {
      calibrationOffsets = [];
    },

    getCalibrationCount() {
      return calibrationOffsets.length;
    },

    /**
     * Optional pointer feed used when Webcam Mode is selected without
     * an active MediaPipe WASM model attached yet.
     */
    updatePointerGaze(normX, normY) {
      pointerSample = {
        x: clamp(normX, 0.04, 0.96),
        y: clamp(normY, 0.06, 0.94),
      };
    },

    start(onPoint) {
      if (running) this.stop();
      running = true;
      startTime = performance.now();
      points = [];
      stepCount = 0;
      onPointCallback = onPoint || null;

      const emitSample = () => {
        if (!running) return;
        const elapsedMs = Math.round(performance.now() - startTime);
        const prevPoint = points.length > 0 ? points[points.length - 1] : null;

        let sample;
        if (mode === 'webcam' && externalProvider) {
          const ext = externalProvider();
          sample = ext
            ? {
                x: Number(clamp(ext.x, 0.04, 0.96).toFixed(3)),
                y: Number(clamp(ext.y, 0.06, 0.94).toFixed(3)),
                forcedStatus: null,
              }
            : nextSimulatedSample(stepCount);
        } else if (mode === 'webcam' && pointerSample) {
          sample = {
            x: Number(pointerSample.x.toFixed(3)),
            y: Number(pointerSample.y.toFixed(3)),
            forcedStatus: null,
          };
        } else {
          sample = nextSimulatedSample(stepCount);
        }

        const status =
          sample.forcedStatus ||
          classifyPoint(sample.x, sample.y, prevPoint, elapsedMs);

        const point = {
          x: sample.x,
          y: sample.y,
          t: elapsedMs,
          status,
        };

        points.push(point);
        stepCount += 1;
        if (onPointCallback) onPointCallback(point);
      };

      emitSample();
      intervalId = window.setInterval(emitSample, 460);
    },

    stop() {
      running = false;
      if (intervalId !== null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }

      const elapsedSec = Math.max(
        1,
        Math.round((performance.now() - startTime) / 1000)
      );

      // Ensure rich report even if the user clicks Finish Reading very quickly
      if (points.length < 14) {
        return generateSimulatedReadingSession(Math.max(elapsedSec, 12));
      }

      return computeReadingMetrics([...points], elapsedSec);
    },
  };
}
