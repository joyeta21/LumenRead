import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import { SCREENING_PASSAGE } from '../data/passages';
import type {
  EyeTrackerInstance,
  GazePoint,
  ReadingSessionReport,
} from '../utils/eyeTracker';

interface ReadingCheckProps {
  demoMode: boolean;
  tracker: EyeTrackerInstance;
  onFinishReading: (report: ReadingSessionReport) => void;
}

export const ReadingCheck: React.FC<ReadingCheckProps> = ({
  demoMode,
  tracker,
  onFinishReading,
}) => {
  const [elapsedSec, setElapsedSec] = useState(0);
  const [gazePoint, setGazePoint] = useState<GazePoint>({
    x: 0.1,
    y: 0.16,
    t: 0,
    status: 'normal',
  });
  const [sampleCount, setSampleCount] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    tracker.setDemoMode(demoMode);
  }, [demoMode, tracker]);

  useEffect(() => {
    setElapsedSec(0);
    setSampleCount(0);

    tracker.start((point) => {
      setGazePoint(point);
      setSampleCount((prev) => prev + 1);
    });

    const timerId = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);

    return () => {
      window.clearInterval(timerId);
    };
  }, [tracker]);

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (demoMode || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const normX = (event.clientX - rect.left) / rect.width;
    const normY = (event.clientY - rect.top) / rect.height;
    tracker.updatePointerGaze(normX, normY);
  };

  const handleRestart = () => {
    setElapsedSec(0);
    setSampleCount(0);
    tracker.start((point) => {
      setGazePoint(point);
      setSampleCount((prev) => prev + 1);
    });
  };

  const handleFinish = () => {
    const report = tracker.stop();
    onFinishReading(report);
  };

  const formatTimer = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const progressPct = Math.min(100, Math.round((elapsedSec / 60) * 100));

  return (
    <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-white/10 bg-[#111827]/80 p-6 shadow-2xl backdrop-blur-md sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-xs font-medium text-[#F59E0B]">
              Step 2 of 4 · 60-Second Reading Check · {SCREENING_PASSAGE.wordCount} words
            </p>
            <h1 className="mt-1 font-display text-2xl font-semibold text-[#F8FAFC]">
              {SCREENING_PASSAGE.title}
            </h1>
          </div>

          <div className="flex items-center gap-5">
            <div className="text-right">
              <div className="font-mono text-2xl font-semibold text-[#38BDF8] tabular-nums">
                {formatTimer(elapsedSec)}
              </div>
              <div className="text-xs text-[#94A3B8] tabular-nums">
                Target ~00:60 · {sampleCount} gaze samples
              </div>
            </div>
          </div>
        </div>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full bg-[#38BDF8] transition-transform duration-300 origin-left shadow-[0_0_10px_rgba(56,189,248,0.6)]"
            style={{ transform: `scaleX(${Math.max(0.02, progressPct / 100)})` }}
          />
        </div>

        <p className="mt-5 text-sm text-[#94A3B8]">
          Read the passage naturally from start to finish. Click{' '}
          <strong className="font-semibold text-[#F8FAFC]">Finish Reading</strong> when you reach the end.
        </p>

        <div
          ref={containerRef}
          onMouseMove={handleMouseMove}
          className="relative mt-6 rounded-xl border border-white/10 bg-[#090D16]/85 p-6 sm:p-10"
        >
          <p className="relative z-10 text-xl leading-[2.05] tracking-[0.012em] text-[#F8FAFC] sm:text-[22px]">
            {SCREENING_PASSAGE.text}
          </p>

          <div
            aria-hidden="true"
            style={{
              left: `${gazePoint.x * 100}%`,
              top: `${gazePoint.y * 100}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className="pointer-events-none absolute z-20 transition-[left,top] duration-300 ease-out"
          >
            <div
              className={`h-5 w-5 rounded-full border-2 transition-colors ${
                gazePoint.status === 'normal'
                  ? 'border-[#38BDF8]/80 bg-[#38BDF8]/25 shadow-[0_0_14px_rgba(56,189,248,0.55)]'
                  : 'border-[#FB7185]/85 bg-[#FB7185]/25 shadow-[0_0_14px_rgba(251,113,133,0.55)]'
              }`}
            />
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleRestart}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-[#F8FAFC] transition-colors duration-150 hover:bg-white/10 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
          >
            <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Restart Timer</span>
          </button>

          <button
            type="button"
            onClick={handleFinish}
            className="inline-flex items-center gap-2 rounded-xl bg-[#38BDF8] px-6 py-3 text-sm font-semibold text-[#090D16] shadow-[0_0_20px_rgba(56,189,248,0.28)] transition-all duration-150 hover:bg-[#7DD3FC] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Finish Reading</span>
          </button>
        </div>
      </div>
    </section>
  );
};
