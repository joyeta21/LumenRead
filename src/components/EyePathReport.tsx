import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Undo2,
} from 'lucide-react';
import { SCREENING_PASSAGE } from '../data/passages';
import type { ReadingSessionReport } from '../utils/eyeTracker';

interface EyePathReportProps {
  report: ReadingSessionReport;
  onFixMyText: () => void;
}

export const EyePathReport: React.FC<EyePathReportProps> = ({
  report,
  onFixMyText,
}) => {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showOverlay, setShowOverlay] = useState(true);

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    if (!box || !canvas) return;

    const drawOverlay = () => {
      const rect = box.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;
      if (width === 0 || height === 0) return;

      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (!showOverlay || report.points.length === 0) return;

      const pts = report.points.map((p) => ({
        x: p.x * width,
        y: p.y * height,
        status: p.status,
      }));

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // 1. Draw glowing emerald (#22C55E) smooth lines and coral-rose (#FB7185) jump/skip arcs
      for (let i = 1; i < pts.length; i += 1) {
        const prev = pts[i - 1];
        const curr = pts[i];

        if (curr.status === 'jump_back' || curr.status === 'line_skip') {
          ctx.save();
          ctx.strokeStyle = '#FB7185';
          ctx.shadowColor = 'rgba(251, 113, 133, 0.55)';
          ctx.shadowBlur = 8;
          ctx.lineWidth = 2.4;
          if (curr.status === 'line_skip') {
            ctx.setLineDash([5, 4]);
          }
          const midX = (prev.x + curr.x) / 2;
          const arcLift = curr.status === 'jump_back' ? -24 : 20;
          const ctrlY = Math.min(prev.y, curr.y) + arcLift;

          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.quadraticCurveTo(midX, ctrlY, curr.x, curr.y);
          ctx.stroke();

          // Directional arrowhead
          const angle = Math.atan2(curr.y - ctrlY, curr.x - midX);
          const headLen = 7.5;
          ctx.setLineDash([]);
          ctx.fillStyle = '#FB7185';
          ctx.beginPath();
          ctx.moveTo(curr.x, curr.y);
          ctx.lineTo(
            curr.x - headLen * Math.cos(angle - Math.PI / 6),
            curr.y - headLen * Math.sin(angle - Math.PI / 6)
          );
          ctx.lineTo(
            curr.x - headLen * Math.cos(angle + Math.PI / 6),
            curr.y - headLen * Math.sin(angle + Math.PI / 6)
          );
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else {
          const isLineReturn = curr.x - prev.x < -width * 0.32;
          ctx.save();
          ctx.strokeStyle = isLineReturn
            ? 'rgba(34, 197, 94, 0.25)'
            : 'rgba(34, 197, 94, 0.9)';
          ctx.shadowColor = isLineReturn
            ? 'transparent'
            : 'rgba(34, 197, 94, 0.45)';
          ctx.shadowBlur = isLineReturn ? 0 : 8;
          ctx.lineWidth = isLineReturn ? 1.4 : 2.5;
          if (isLineReturn) ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          const cx = (prev.x + curr.x) / 2;
          const cy = (prev.y + curr.y) / 2;
          ctx.quadraticCurveTo(prev.x, prev.y, cx, cy);
          ctx.lineTo(curr.x, curr.y);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 2. Draw coral-rose (#FB7185) pulse rings for pauses & jump_back fixations
      for (let i = 0; i < pts.length; i += 1) {
        const pt = pts[i];
        if (pt.status === 'pause' || pt.status === 'jump_back') {
          ctx.save();
          ctx.shadowColor = 'rgba(251, 113, 133, 0.55)';
          ctx.shadowBlur = 10;

          // Outer pulse halo ring
          ctx.strokeStyle = 'rgba(251, 113, 133, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.status === 'pause' ? 14 : 11, 0, Math.PI * 2);
          ctx.stroke();

          // Inner ring + core
          ctx.fillStyle = 'rgba(251, 113, 133, 0.2)';
          ctx.strokeStyle = '#FB7185';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.status === 'pause' ? 9 : 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#FB7185';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (pt.status === 'normal' && i % 2 === 0) {
          ctx.save();
          ctx.fillStyle = '#22C55E';
          ctx.shadowColor = 'rgba(34, 197, 94, 0.5)';
          ctx.shadowBlur = 6;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    };

    drawOverlay();
    const observer = new ResizeObserver(() => drawOverlay());
    observer.observe(box);

    return () => observer.disconnect();
  }, [report, showOverlay]);

  const comfortLabel =
    report.comfortScore >= 82
      ? 'Comfortable Flow'
      : report.comfortScore >= 65
      ? 'Moderate Friction'
      : 'High Visual Effort';

  const wpm = Math.round(
    (SCREENING_PASSAGE.wordCount / Math.max(1, report.durationSec)) * 60
  );

  // Circular progress ring math
  const ringRadius = 24;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (report.comfortScore / 100) * ringCircumference;

  return (
    <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-white/10 bg-[#111827]/80 p-6 shadow-2xl backdrop-blur-md sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-xs font-medium text-[#F59E0B]">
              Step 3 of 4 · Eye-Path Report · {report.durationSec}s ({wpm} WPM)
            </p>
            <h1 className="mt-1 font-display text-2xl font-semibold text-[#F8FAFC]">
              Visual Tracking Summary
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setShowOverlay((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:bg-white/10 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
          >
            {showOverlay ? (
              <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{showOverlay ? 'Hide Eye Path' : 'Show Eye Path'}</span>
          </button>
        </div>

        <div
          ref={boxRef}
          className="relative mt-6 rounded-xl border border-white/10 bg-[#090D16]/85 p-6 sm:p-10"
        >
          <p className="relative z-10 text-xl leading-[2.05] tracking-[0.012em] text-[#F8FAFC] sm:text-[22px]">
            {SCREENING_PASSAGE.text}
          </p>

          <canvas
            ref={canvasRef}
            aria-label="Eye-path overlay showing emerald forward reading paths and coral-red pause rings and backward arcs"
            className="pointer-events-none absolute inset-0 z-20"
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#94A3B8]">
          <div className="inline-flex items-center gap-2">
            <span
              className="inline-block h-0.5 w-5 bg-[#22C55E] shadow-[0_0_8px_rgba(34,197,94,0.7)]"
              aria-hidden="true"
            />
            <span>Emerald path: Steady forward tracking</span>
          </div>
          <div className="inline-flex items-center gap-2">
            <span
              className="inline-block h-3 w-3 rounded-full border-2 border-[#FB7185] bg-[#FB7185]/20"
              aria-hidden="true"
            />
            <span>Coral ring: Long decoding pause</span>
          </div>
          <div className="inline-flex items-center gap-2">
            <span
              className="inline-block h-0.5 w-5 border-t-2 border-dashed border-[#FB7185]"
              aria-hidden="true"
            />
            <span>Coral arc: Backward jump or line skip</span>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-5 md:grid-cols-3">
        {/* Card 1: Comfort Score with Circular Progress Ring */}
        <div className="rounded-2xl border border-white/10 bg-[#111827]/80 p-6 shadow-2xl backdrop-blur-md transition-colors duration-150 hover:border-white/20">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="text-sm font-medium text-[#94A3B8]">
                Comfort Score
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-semibold text-[#F8FAFC] tabular-nums">
                  {report.comfortScore}
                </span>
                <span className="text-sm text-[#94A3B8] tabular-nums">/ 100</span>
              </div>
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#F59E0B]">
                <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{comfortLabel}</span>
              </p>
            </div>

            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
              <svg className="h-16 w-16 -rotate-90" viewBox="0 0 60 60">
                <circle
                  cx="30"
                  cy="30"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.1)"
                  strokeWidth="5"
                />
                <circle
                  cx="30"
                  cy="30"
                  r={ringRadius}
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <span className="absolute font-mono text-xs font-semibold text-[#F59E0B] tabular-nums">
                {report.comfortScore}%
              </span>
            </div>
          </div>
        </div>

        {/* Card 2: Backward Jumps */}
        <div className="rounded-2xl border border-white/10 bg-[#111827]/80 p-6 shadow-2xl backdrop-blur-md transition-colors duration-150 hover:border-white/20">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-[#94A3B8]">
              Backward Jumps
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#FB7185]/25 bg-[#FB7185]/10 text-[#FB7185]">
              <Undo2 className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-semibold text-[#F8FAFC] tabular-nums">
              {report.backwardJumps}
            </span>
            <span className="text-sm text-[#94A3B8]">regressions</span>
          </div>
          <p className="mt-2 text-xs text-[#94A3B8]">
            Re-reading earlier words on the same line
          </p>
        </div>

        {/* Card 3: Line Skips & Pauses */}
        <div className="rounded-2xl border border-white/10 bg-[#111827]/80 p-6 shadow-2xl backdrop-blur-md transition-colors duration-150 hover:border-white/20">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-[#94A3B8]">
              Line Skips &amp; Pauses
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#38BDF8]/25 bg-[#38BDF8]/10 text-[#38BDF8]">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-semibold text-[#F8FAFC] tabular-nums">
              {report.lineSkips + report.longPauses}
            </span>
            <span className="text-sm text-[#94A3B8] tabular-nums">
              ({report.lineSkips} skips · {report.longPauses} pauses)
            </span>
          </div>
          <p className="mt-2 text-xs text-[#94A3B8]">
            Vertical line drifts and extended word pauses
          </p>
        </div>
      </div>

      <div className="mt-6 flex justify-end">
        <button
          type="button"
          onClick={onFixMyText}
          className="inline-flex items-center gap-2 rounded-xl bg-[#38BDF8] px-6 py-3 text-sm font-semibold text-[#090D16] shadow-[0_0_20px_rgba(56,189,248,0.28)] transition-all duration-150 hover:bg-[#7DD3FC] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
        >
          <span>Fix My Text</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
};
