import React from 'react';
import {
  CheckCircle2,
  Printer,
  RotateCcw,
  TrendingUp,
} from 'lucide-react';
import { ADAPTIVE_PASSAGE, SCREENING_PASSAGE } from '../data/passages';
import type {
  AdaptiveSettings,
  ReadingSessionReport,
} from '../utils/eyeTracker';

interface TeacherViewProps {
  demoMode: boolean;
  report: ReadingSessionReport;
  settings: AdaptiveSettings;
  adaptiveDurationSec: number | null;
  onStartNewCheck: () => void;
}

const SETTING_LABELS: Array<{ key: keyof AdaptiveSettings; label: string }> = [
  { key: 'extraSpacing', label: 'Extra Letter & Line Spacing' },
  { key: 'creamBackground', label: 'Soft Cream Paper (#FDF6E3)' },
  { key: 'lineFocusRuler', label: 'Moving Line-Focus Ruler' },
  { key: 'bionicBold', label: 'Bionic Bold Fixation Anchors' },
  { key: 'colorCuesBdpq', label: 'Soft Color Cues on b, d, p, q' },
];

export const TeacherView: React.FC<TeacherViewProps> = ({
  demoMode,
  report,
  settings,
  adaptiveDurationSec,
  onStartNewCheck,
}) => {
  const beforeSec = Math.max(1, report.durationSec);
  const beforeWpm = Math.round((SCREENING_PASSAGE.wordCount / beforeSec) * 60);

  const isMeasuredAfter = adaptiveDurationSec !== null && adaptiveDurationSec > 0;
  const activeSupportCount = Object.values(settings).filter(Boolean).length;
  const estimatedAfterSec = Math.max(
    12,
    Math.round(beforeSec * (1 - Math.min(0.26, activeSupportCount * 0.045)))
  );
  const afterSec = isMeasuredAfter ? adaptiveDurationSec : estimatedAfterSec;
  const afterWpm = Math.round((ADAPTIVE_PASSAGE.wordCount / afterSec) * 60);

  const wpmDelta = afterWpm - beforeWpm;
  const wpmPctDelta = Math.round((wpmDelta / Math.max(1, beforeWpm)) * 100);

  const projectedComfort = Math.min(
    96,
    report.comfortScore + activeSupportCount * 5
  );
  const projectedJumps = Math.max(
    0,
    report.backwardJumps - (settings.lineFocusRuler ? 2 : 0) - (settings.extraSpacing ? 1 : 0)
  );
  const projectedSkips = Math.max(
    0,
    report.lineSkips - (settings.lineFocusRuler ? report.lineSkips : 0)
  );

  const enabledSupports = SETTING_LABELS.filter((item) => settings[item.key]);
  const reportDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="print-card rounded-2xl border border-white/10 bg-[#111827]/80 p-6 shadow-2xl backdrop-blur-md sm:p-10">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <p className="text-xs font-medium text-[#F59E0B]">
              Teacher View · Classroom Reading Summary · {reportDate} ·{' '}
              {demoMode ? 'Simulated Gaze' : 'Webcam Tracking'}
            </p>
            <h1 className="mt-1 font-display text-2xl font-semibold text-[#F8FAFC] sm:text-3xl">
              Before vs. After LumenRead
            </h1>
          </div>

          <div className="no-print flex items-center gap-3">
            <button
              type="button"
              onClick={onStartNewCheck}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-[#F8FAFC] transition-colors duration-150 hover:bg-white/10 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
            >
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>New Check</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#38BDF8] px-5 py-2.5 text-sm font-semibold text-[#090D16] shadow-[0_0_20px_rgba(56,189,248,0.28)] transition-all duration-150 hover:bg-[#7DD3FC] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
            >
              <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Print Report</span>
            </button>
          </div>
        </div>

        {/* Before vs After Comparison Grid */}
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div className="print-subcard rounded-xl border border-white/10 bg-[#090D16]/70 p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
                Before LumenRead
              </h2>
              <span className="text-xs font-medium text-[#94A3B8]">
                Standard Layout
              </span>
            </div>

            <dl className="mt-5 divide-y divide-white/10 text-sm">
              <div className="flex items-center justify-between py-3">
                <dt className="text-[#94A3B8]">Reading Speed</dt>
                <dd className="font-mono font-semibold text-[#F8FAFC] tabular-nums">
                  {beforeWpm} WPM ({beforeSec}s)
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-[#94A3B8]">Comfort Score</dt>
                <dd className="font-mono font-semibold text-[#F59E0B] tabular-nums">
                  {report.comfortScore} / 100
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-[#94A3B8]">Backward Jumps</dt>
                <dd className="font-mono font-semibold text-[#FB7185] tabular-nums">
                  {report.backwardJumps} regressions
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-[#94A3B8]">Line Skips &amp; Pauses</dt>
                <dd className="font-mono font-semibold text-[#F8FAFC] tabular-nums">
                  {report.lineSkips} skips · {report.longPauses} pauses
                </dd>
              </div>
            </dl>
          </div>

          <div className="print-subcard rounded-xl border border-[#38BDF8]/25 bg-[#38BDF8]/5 p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
                After LumenRead
              </h2>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#22C55E]">
                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {wpmDelta >= 0 ? `+${wpmPctDelta}% pace` : `${wpmPctDelta}% pace`}
                </span>
              </span>
            </div>

            <dl className="mt-5 divide-y divide-white/10 text-sm">
              <div className="flex items-center justify-between py-3">
                <dt className="text-[#94A3B8]">
                  Reading Speed {!isMeasuredAfter && '(Projected)'}
                </dt>
                <dd className="font-mono font-semibold text-[#38BDF8] tabular-nums">
                  {afterWpm} WPM ({afterSec}s)
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-[#94A3B8]">Projected Comfort Score</dt>
                <dd className="font-mono font-semibold text-[#22C55E] tabular-nums">
                  {projectedComfort} / 100
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-[#94A3B8]">Estimated Regressions</dt>
                <dd className="font-mono font-semibold text-[#22C55E] tabular-nums">
                  {projectedJumps} regressions
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-[#94A3B8]">Line Skips Mitigated</dt>
                <dd className="font-mono font-semibold text-[#22C55E] tabular-nums">
                  {projectedSkips} skips ({activeSupportCount} aids active)
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Active Adaptive Accommodations */}
        <div className="mt-8 border-t border-white/10 pt-6">
          <h3 className="text-sm font-semibold text-[#F8FAFC]">
            Recommended Classroom Text Accommodations
          </h3>
          {enabledSupports.length > 0 ? (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {enabledSupports.map((support) => (
                <li
                  key={support.key}
                  className="flex items-center gap-2.5 text-sm text-[#F8FAFC]"
                >
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-[#22C55E]"
                    aria-hidden="true"
                  />
                  <span>{support.label}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-[#94A3B8]">
              No extra adaptive modifications were enabled for this session.
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
