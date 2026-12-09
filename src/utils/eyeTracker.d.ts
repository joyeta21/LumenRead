export type GazeStatus = 'normal' | 'jump_back' | 'line_skip' | 'pause';

export interface GazePoint {
  x: number;
  y: number;
  t: number;
  status: GazeStatus;
}

export interface ReadingSessionReport {
  durationSec: number;
  comfortScore: number;
  backwardJumps: number;
  lineSkips: number;
  longPauses: number;
  points: GazePoint[];
}

export interface AdaptiveSettings {
  extraSpacing: boolean;
  creamBackground: boolean;
  lineFocusRuler: boolean;
  bionicBold: boolean;
  colorCuesBdpq: boolean;
}

export interface EyeTrackerInstance {
  setDemoMode: (isDemo: boolean) => void;
  getMode: () => 'demo' | 'webcam';
  setExternalProvider: (providerFn: (() => { x: number; y: number } | null) | null) => void;
  recordCalibrationPoint: (
    target: { x: number; y: number },
    observed: { x: number; y: number }
  ) => void;
  clearCalibration: () => void;
  getCalibrationCount: () => number;
  updatePointerGaze: (normX: number, normY: number) => void;
  start: (onPoint?: (point: GazePoint) => void) => void;
  stop: () => ReadingSessionReport;
}

export declare const EYE_TRACKER_STATUSES: {
  NORMAL: 'normal';
  JUMP_BACK: 'jump_back';
  LINE_SKIP: 'line_skip';
  PAUSE: 'pause';
};

export declare function computeReadingMetrics(
  points: GazePoint[],
  durationSec: number
): ReadingSessionReport;

export declare function generateSimulatedReadingSession(
  durationSec?: number
): ReadingSessionReport;

export declare function recommendAdaptiveSettings(
  report: ReadingSessionReport
): AdaptiveSettings;

export declare function createEyeTracker(options?: {
  demoMode?: boolean;
}): EyeTrackerInstance;
