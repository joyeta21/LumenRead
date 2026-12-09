import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Camera, Check, Crosshair, RotateCcw } from 'lucide-react';
import type { EyeTrackerInstance } from '../utils/eyeTracker';

interface SetupCalibrationProps {
  demoMode: boolean;
  tracker: EyeTrackerInstance;
  onCalibrationComplete: () => void;
  onEnableDemoMode: () => void;
}

interface CalibrationDot {
  id: number;
  label: string;
  xPercent: number;
  yPercent: number;
}

const CALIBRATION_DOTS: CalibrationDot[] = [
  { id: 1, label: 'Top Left', xPercent: 10, yPercent: 15 },
  { id: 2, label: 'Top Right', xPercent: 90, yPercent: 15 },
  { id: 3, label: 'Bottom Right', xPercent: 90, yPercent: 85 },
  { id: 4, label: 'Bottom Left', xPercent: 10, yPercent: 85 },
  { id: 5, label: 'Center', xPercent: 50, yPercent: 50 },
];

export const SetupCalibration: React.FC<SetupCalibrationProps> = ({
  demoMode,
  tracker,
  onCalibrationComplete,
  onEnableDemoMode,
}) => {
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [activeDotIndex, setActiveDotIndex] = useState(0);
  const [completedDots, setCompletedDots] = useState<number[]>([]);
  const [webcamStatus, setWebcamStatus] = useState<
    'idle' | 'requesting' | 'ready' | 'error'
  >('idle');
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    let active = true;

    async function setupCamera() {
      if (demoMode) {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }
        setWebcamStatus('idle');
        setWebcamError(null);
        return;
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setWebcamStatus('error');
        setWebcamError(
          'Webcam API is unavailable in this browser context. Switch to Demo Mode to continue.'
        );
        return;
      }

      setWebcamStatus('requesting');
      setWebcamError(null);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setWebcamStatus('ready');
      } catch {
        if (!active) return;
        setWebcamStatus('error');
        setWebcamError(
          'Camera permission was blocked or no webcam was detected. You can switch to Demo Mode: Simulated Gaze anytime.'
        );
      }
    }

    setupCamera();

    return () => {
      active = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [demoMode]);

  const startCalibration = () => {
    tracker.clearCalibration();
    setCompletedDots([]);
    setActiveDotIndex(0);
    setIsCalibrating(true);
  };

  const handleDotClick = (dot: CalibrationDot, index: number) => {
    if (index !== activeDotIndex) return;

    tracker.recordCalibrationPoint(
      { x: dot.xPercent / 100, y: dot.yPercent / 100 },
      { x: dot.xPercent / 100, y: dot.yPercent / 100 }
    );

    const nextCompleted = [...completedDots, dot.id];
    setCompletedDots(nextCompleted);

    if (index < CALIBRATION_DOTS.length - 1) {
      setActiveDotIndex(index + 1);
    } else {
      window.setTimeout(() => {
        onCalibrationComplete();
      }, 420);
    }
  };

  const isFinished = completedDots.length === CALIBRATION_DOTS.length;

  return (
    <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      {!isCalibrating ? (
        <div className="grid gap-8 lg:grid-cols-12 lg:items-stretch">
          <div className="rounded-2xl border border-white/10 bg-[#111827]/80 p-8 shadow-2xl backdrop-blur-md lg:col-span-7 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-[#F59E0B]">
                Step 1 of 4 · Calibration &amp; Readiness
              </p>
              <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#F8FAFC] text-balance sm:text-4xl">
                60-Second Reading Comfort Check
              </h1>
              <p className="mt-3 text-base leading-relaxed text-[#94A3B8]">
                Spot reading friction early and personalize spacing, contrast, and letter cues in one minute.
              </p>

              <div className="mt-8 border-t border-white/10 pt-6">
                <h2 className="text-sm font-semibold text-[#F8FAFC]">
                  How the check works
                </h2>
                <ol className="mt-4 grid gap-3.5 text-sm text-[#94A3B8] sm:grid-cols-2">
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono text-xs font-semibold text-[#38BDF8] tabular-nums mt-0.5">
                      01
                    </span>
                    <span>Click 5 glowing dots on screen to align gaze tracking.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono text-xs font-semibold text-[#38BDF8] tabular-nums mt-0.5">
                      02
                    </span>
                    <span>Read a short 60-word passage at your natural pace.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono text-xs font-semibold text-[#38BDF8] tabular-nums mt-0.5">
                      03
                    </span>
                    <span>Review backward jumps, skips, and pauses on your text.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono text-xs font-semibold text-[#38BDF8] tabular-nums mt-0.5">
                      04
                    </span>
                    <span>Test personalized spacing, focus ruler, and letter cues.</span>
                  </li>
                </ol>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={startCalibration}
                className="inline-flex items-center gap-2 rounded-xl bg-[#38BDF8] px-5 py-3 text-sm font-semibold text-[#090D16] shadow-[0_0_20px_rgba(56,189,248,0.28)] transition-all duration-150 hover:bg-[#7DD3FC] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
              >
                <Crosshair className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Start 5-Dot Calibration</span>
              </button>

              <button
                type="button"
                onClick={onCalibrationComplete}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#94A3B8] transition-colors duration-150 hover:text-[#F8FAFC] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
              >
                <span>Skip to Reading</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#111827]/80 p-6 shadow-2xl backdrop-blur-md lg:col-span-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#F8FAFC]">
                  Tracking Input
                </h2>
                <span className="text-xs text-[#94A3B8]">
                  {demoMode ? 'Simulated Gaze' : 'Webcam Feed'}
                </span>
              </div>

              <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-[#090D16]/70 aspect-[4/3] flex items-center justify-center relative">
                {demoMode ? (
                  <div className="px-6 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#38BDF8]/30 bg-[#38BDF8]/10 text-[#38BDF8]">
                      <Crosshair className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <p className="mt-3 text-sm font-medium text-[#F8FAFC]">
                      Demo Mode Active
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                      Generates realistic reading saccades, pauses, and regressions without requiring a camera.
                    </p>
                  </div>
                ) : webcamStatus === 'ready' ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="h-full w-full -scale-x-100 object-cover"
                  />
                ) : webcamStatus === 'requesting' ? (
                  <div className="px-6 text-center text-sm text-[#94A3B8]">
                    Requesting camera access...
                  </div>
                ) : (
                  <div className="px-6 text-center">
                    <Camera className="mx-auto h-7 w-7 text-[#94A3B8]" aria-hidden="true" />
                    <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">
                      {webcamError || 'Camera preview unavailable.'}
                    </p>
                    <button
                      type="button"
                      onClick={onEnableDemoMode}
                      className="mt-3 rounded-lg border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-3 py-1.5 text-xs font-medium text-[#38BDF8] transition-colors hover:bg-[#38BDF8]/20"
                    >
                      Use Demo Mode Instead
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-4 border-t border-white/10 pt-4 text-xs text-[#94A3B8] flex items-center justify-between gap-2">
              <span>No video is recorded or uploaded</span>
              <span className="tabular-nums text-[#F8FAFC]">5-point setup</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-white/10 bg-[#111827]/80 p-6 shadow-2xl backdrop-blur-md sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#F8FAFC]">
                5-Dot Eye Calibration
              </h2>
              <p className="mt-1 text-sm text-[#94A3B8]">
                {isFinished
                  ? 'Calibration complete. Opening your reading passage...'
                  : `Look directly at the glowing cyan dot (${CALIBRATION_DOTS[activeDotIndex].label}) and click it.`}
              </p>
            </div>

            <div className="flex items-center gap-4">
              <span className="font-mono text-sm font-medium text-[#38BDF8] tabular-nums">
                {completedDots.length} / {CALIBRATION_DOTS.length} dots
              </span>
              <button
                type="button"
                onClick={() => setIsCalibrating(false)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#94A3B8] transition-colors hover:bg-white/10 hover:text-[#F8FAFC]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cancel</span>
              </button>
            </div>
          </div>

          <div
            aria-label="Calibration target area"
            className="relative mt-6 h-[440px] w-full rounded-xl border border-white/10 bg-[#090D16]"
          >
            {CALIBRATION_DOTS.map((dot, index) => {
              const isDone = completedDots.includes(dot.id);
              const isCurrent = index === activeDotIndex && !isFinished;

              return (
                <button
                  key={dot.id}
                  type="button"
                  disabled={!isCurrent}
                  onClick={() => handleDotClick(dot, index)}
                  aria-label={`Calibration dot ${dot.id} of 5: ${dot.label}`}
                  style={{
                    left: `${dot.xPercent}%`,
                    top: `${dot.yPercent}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className={`absolute flex h-12 w-12 items-center justify-center rounded-full transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] ${
                    isDone
                      ? 'bg-[#22C55E] text-[#090D16] scale-95 shadow-[0_0_16px_rgba(34,197,94,0.4)]'
                      : isCurrent
                      ? 'bg-[#38BDF8] text-[#090D16] scale-110 hover:scale-125 cursor-pointer ring-4 ring-[#38BDF8]/30 shadow-[0_0_26px_rgba(56,189,248,0.6)]'
                      : 'bg-white/10 text-[#94A3B8] scale-90 cursor-default'
                  }`}
                >
                  {isDone ? (
                    <Check className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <span className="font-mono text-xs font-bold tabular-nums">
                      {dot.id}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
