import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Play,
  RotateCcw,
  Square,
} from 'lucide-react';
import { ADAPTIVE_PASSAGE, SCREENING_PASSAGE } from '../data/passages';
import type {
  AdaptiveSettings,
  ReadingSessionReport,
} from '../utils/eyeTracker';

interface AdaptiveReaderProps {
  report: ReadingSessionReport;
  settings: AdaptiveSettings;
  recommendedSettings: AdaptiveSettings;
  onChangeSettings: (next: AdaptiveSettings) => void;
  adaptiveDurationSec: number | null;
  onSaveAdaptiveDuration: (durationSec: number) => void;
  onOpenTeacherView: () => void;
}

interface LineBand {
  top: number;
  height: number;
}

const BDPQ_LIGHT_STYLE: Record<string, string> = {
  b: 'text-[#1D4ED8] bg-[#DBEAFE]/85 rounded-[2px] px-[0.5px]',
  d: 'text-[#15803D] bg-[#DCFCE7]/85 rounded-[2px] px-[0.5px]',
  p: 'text-[#B45309] bg-[#FEF3C7]/90 rounded-[2px] px-[0.5px]',
  q: 'text-[#7E22CE] bg-[#F3E8FF]/90 rounded-[2px] px-[0.5px]',
};

const BDPQ_DARK_STYLE: Record<string, string> = {
  b: 'text-[#7DD3FC] bg-[#38BDF8]/20 rounded-[2px] px-[0.5px]',
  d: 'text-[#6EE7B7] bg-[#22C55E]/20 rounded-[2px] px-[0.5px]',
  p: 'text-[#FCD34D] bg-[#F59E0B]/20 rounded-[2px] px-[0.5px]',
  q: 'text-[#F9A8D4] bg-[#FB7185]/20 rounded-[2px] px-[0.5px]',
};

function renderToken(
  token: string,
  index: number,
  bionicBold: boolean,
  colorCuesBdpq: boolean,
  isCreamPaper: boolean
) {
  if (/^\s+$/.test(token)) {
    return <React.Fragment key={index}>{token}</React.Fragment>;
  }

  const match = token.match(/^([^A-Za-z]*)([A-Za-z]+)([^A-Za-z]*)$/);
  if (!match) {
    return <React.Fragment key={index}>{token}</React.Fragment>;
  }

  const [, prefix, word, suffix] = match;
  const boldCount = bionicBold ? (word.length <= 2 ? 1 : 2) : 0;
  const palette = isCreamPaper ? BDPQ_LIGHT_STYLE : BDPQ_DARK_STYLE;

  const chars = word.split('').map((ch, charIdx) => {
    const lower = ch.toLowerCase();
    const cueClass = colorCuesBdpq ? palette[lower] || '' : '';
    const isBionicPart = charIdx < boldCount;

    if (!cueClass && !isBionicPart) {
      return <React.Fragment key={charIdx}>{ch}</React.Fragment>;
    }

    const bionicTone = isCreamPaper ? 'font-bold text-[#0F172A]' : 'font-bold text-white';

    return (
      <span
        key={charIdx}
        className={`${isBionicPart ? bionicTone : ''} ${cueClass}`}
      >
        {ch}
      </span>
    );
  });

  return (
    <span key={index}>
      {prefix}
      {chars}
      {suffix}
    </span>
  );
}

export const AdaptiveReader: React.FC<AdaptiveReaderProps> = ({
  report,
  settings,
  recommendedSettings,
  onChangeSettings,
  adaptiveDurationSec,
  onSaveAdaptiveDuration,
  onOpenTeacherView,
}) => {
  const tokens = useMemo(() => ADAPTIVE_PASSAGE.text.split(/(\s+)/), []);

  const readerCardRef = useRef<HTMLDivElement | null>(null);
  const paragraphRef = useRef<HTMLParagraphElement | null>(null);
  const [lineBands, setLineBands] = useState<LineBand[]>([]);
  const [activeLineIndex, setActiveLineIndex] = useState(0);

  // Reading timer for Before vs. After comparison
  const [isTiming, setIsTiming] = useState(false);
  const [liveSec, setLiveSec] = useState(adaptiveDurationSec ?? 0);
  const timerStartRef = useRef<number>(0);

  useEffect(() => {
    if (!isTiming) return;
    timerStartRef.current = performance.now();
    setLiveSec(0);

    const id = window.setInterval(() => {
      setLiveSec(
        Math.max(1, Math.round((performance.now() - timerStartRef.current) / 1000))
      );
    }, 250);

    return () => window.clearInterval(id);
  }, [isTiming]);

  const handleToggleTimer = () => {
    if (isTiming) {
      const finalSec = Math.max(
        1,
        Math.round((performance.now() - timerStartRef.current) / 1000)
      );
      setIsTiming(false);
      setLiveSec(finalSec);
      onSaveAdaptiveDuration(finalSec);
    } else {
      setIsTiming(true);
    }
  };

  const measureLines = useCallback(() => {
    const card = readerCardRef.current;
    const p = paragraphRef.current;
    if (!card || !p) return;

    const cardRect = card.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(p);
    const rects = Array.from(range.getClientRects()).filter(
      (r) => r.width > 4 && r.height > 4
    );

    const grouped: LineBand[] = [];
    for (const r of rects) {
      const relTop = r.top - cardRect.top;
      const existing = grouped.find(
        (line) => Math.abs(line.top - relTop) < Math.max(8, r.height * 0.45)
      );
      if (existing) {
        existing.height = Math.max(existing.height, r.height);
      } else {
        grouped.push({ top: relTop, height: r.height });
      }
    }

    grouped.sort((a, b) => a.top - b.top);
    setLineBands(grouped);
    setActiveLineIndex((prev) =>
      grouped.length > 0 ? Math.min(prev, grouped.length - 1) : 0
    );
  }, []);

  useEffect(() => {
    const frameId = window.requestAnimationFrame(measureLines);
    const observer = new ResizeObserver(() => measureLines());
    if (readerCardRef.current) {
      observer.observe(readerCardRef.current);
    }
    return () => {
      window.cancelAnimationFrame(frameId);
      observer.disconnect();
    };
  }, [
    measureLines,
    settings.extraSpacing,
    settings.bionicBold,
    settings.colorCuesBdpq,
  ]);

  useEffect(() => {
    if (!settings.lineFocusRuler || lineBands.length === 0) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveLineIndex((prev) => Math.min(lineBands.length - 1, prev + 1));
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveLineIndex((prev) => Math.max(0, prev - 1));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [settings.lineFocusRuler, lineBands.length]);

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!settings.lineFocusRuler || !readerCardRef.current || lineBands.length === 0) {
      return;
    }
    const cardRect = readerCardRef.current.getBoundingClientRect();
    const relY = event.clientY - cardRect.top;

    let closestIdx = 0;
    let minDistance = Infinity;
    for (let i = 0; i < lineBands.length; i += 1) {
      const center = lineBands[i].top + lineBands[i].height / 2;
      const dist = Math.abs(relY - center);
      if (dist < minDistance) {
        minDistance = dist;
        closestIdx = i;
      }
    }
    setActiveLineIndex(closestIdx);
  };

  const toggleSetting = (key: keyof AdaptiveSettings) => {
    onChangeSettings({
      ...settings,
      [key]: !settings[key],
    });
  };

  const beforeWpm = Math.round(
    (SCREENING_PASSAGE.wordCount / Math.max(1, report.durationSec)) * 60
  );
  const effectiveAfterSec = isTiming ? liveSec : adaptiveDurationSec;
  const afterWpm =
    effectiveAfterSec && effectiveAfterSec > 0
      ? Math.round((ADAPTIVE_PASSAGE.wordCount / effectiveAfterSec) * 60)
      : null;

  const activeBand = lineBands[activeLineIndex] || null;
  const padY = settings.extraSpacing ? 8 : 6;
  const bandTop = activeBand ? Math.max(0, activeBand.top - padY) : 0;
  const bandBottom = activeBand ? activeBand.top + activeBand.height + padY : 0;

  const toggleItems: Array<{
    key: keyof AdaptiveSettings;
    label: string;
    detail: string;
  }> = [
    {
      key: 'extraSpacing',
      label: 'Extra Letter & Line Spacing',
      detail: 'Widens character and line gaps to prevent crowding',
    },
    {
      key: 'creamBackground',
      label: 'Soft Cream Paper (#FDF6E3)',
      detail: 'Switches from Warm Charcoal to soft cream paper',
    },
    {
      key: 'lineFocusRuler',
      label: 'Moving Line-Focus Ruler',
      detail: 'Tracks mouse or ↑ / ↓ keys and dims surrounding lines',
    },
    {
      key: 'bionicBold',
      label: 'Bionic Bold',
      detail: 'Bolds the first two letters of each word as visual anchors',
    },
    {
      key: 'colorCuesBdpq',
      label: 'Soft Color Cues (b, d, p, q)',
      detail: 'Differentiates mirror-image letters with calm hues',
    },
  ];

  const isCream = settings.creamBackground;
  const scrimBg = isCream ? 'bg-[#FDF6E3]/82' : 'bg-[#18181B]/82';
  const focusBorder = isCream
    ? 'border-[#2563EB]/35'
    : 'border-[#38BDF8]/40';
  const activePalette = isCream ? BDPQ_LIGHT_STYLE : BDPQ_DARK_STYLE;

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left / Main Adaptive Reading Stage */}
        <div className="lg:col-span-8">
          <div className="rounded-2xl border border-white/10 bg-[#111827]/80 p-6 shadow-2xl backdrop-blur-md sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <p className="text-xs font-medium text-[#F59E0B]">
                  Step 4 of 4 · Adaptive Reader · {ADAPTIVE_PASSAGE.wordCount} words
                </p>
                <h1 className="mt-1 font-display text-2xl font-semibold text-[#F8FAFC]">
                  {ADAPTIVE_PASSAGE.title}
                </h1>
              </div>

              {settings.lineFocusRuler && lineBands.length > 0 && (
                <div className="flex items-center gap-1.5 text-xs text-[#94A3B8]">
                  <span className="tabular-nums">
                    Line {activeLineIndex + 1} / {lineBands.length}
                  </span>
                  <button
                    type="button"
                    aria-label="Focus previous line"
                    onClick={() => setActiveLineIndex((p) => Math.max(0, p - 1))}
                    className="rounded-lg border border-white/15 bg-white/5 p-1 text-[#F8FAFC] hover:bg-white/10"
                  >
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Focus next line"
                    onClick={() =>
                      setActiveLineIndex((p) =>
                        Math.min(lineBands.length - 1, p + 1)
                      )
                    }
                    className="rounded-lg border border-white/15 bg-white/5 p-1 text-[#F8FAFC] hover:bg-white/10"
                  >
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            <div
              ref={readerCardRef}
              onMouseMove={handleMouseMove}
              className={`relative mt-6 overflow-hidden rounded-xl border p-6 transition-colors duration-200 sm:p-10 ${
                isCream
                  ? 'border-[#E6DEC5] bg-[#FDF6E3] text-[#1E293B]'
                  : 'border-white/10 bg-[#18181B] text-[#E2E8F0]'
              }`}
            >
              <p
                ref={paragraphRef}
                style={{
                  letterSpacing: settings.extraSpacing ? '0.06em' : '0.01em',
                  wordSpacing: settings.extraSpacing ? '0.2em' : 'normal',
                  lineHeight: settings.extraSpacing ? '2.3' : '1.78',
                }}
                className={`relative z-10 text-xl transition-all duration-150 sm:text-[22px] ${
                  isCream ? 'text-[#1E293B]' : 'text-[#E2E8F0]'
                }`}
              >
                {tokens.map((token, idx) =>
                  renderToken(
                    token,
                    idx,
                    settings.bionicBold,
                    settings.colorCuesBdpq,
                    isCream
                  )
                )}
              </p>

              {/* Moving Line-Focus Ruler Overlay */}
              {settings.lineFocusRuler && activeBand && (
                <>
                  <div
                    aria-hidden="true"
                    style={{ height: `${bandTop}px` }}
                    className={`pointer-events-none absolute inset-x-0 top-0 z-20 transition-[height] duration-100 ${scrimBg}`}
                  />
                  <div
                    aria-hidden="true"
                    style={{
                      top: `${bandTop}px`,
                      height: `${bandBottom - bandTop}px`,
                    }}
                    className={`pointer-events-none absolute inset-x-0 z-20 border-y transition-[top,height] duration-100 ${focusBorder}`}
                  />
                  <div
                    aria-hidden="true"
                    style={{ top: `${bandBottom}px` }}
                    className={`pointer-events-none absolute inset-x-0 bottom-0 z-20 transition-[top] duration-100 ${scrimBg}`}
                  />
                </>
              )}
            </div>

            {settings.colorCuesBdpq && (
              <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-[#94A3B8]">
                <span>Letter cues active:</span>
                <span className="inline-flex items-center gap-1.5">
                  <strong className={activePalette.b}>b</strong>
                  <span>cyan</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <strong className={activePalette.d}>d</strong>
                  <span>emerald</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <strong className={activePalette.p}>p</strong>
                  <span>amber</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <strong className={activePalette.q}>q</strong>
                  <span>rose</span>
                </span>
              </div>
            )}

            {/* Simple Reading Timer & Before vs After Speed */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
              <div className="flex flex-wrap items-center gap-6">
                <div>
                  <div className="text-xs text-[#94A3B8]">Before (Standard)</div>
                  <div className="mt-0.5 font-mono text-base font-semibold text-[#F8FAFC] tabular-nums">
                    {beforeWpm} WPM · {report.durationSec}s
                  </div>
                </div>

                <div className="h-8 w-px bg-white/10 hidden sm:block" aria-hidden="true" />

                <div>
                  <div className="text-xs text-[#94A3B8]">After (Adaptive)</div>
                  <div className="mt-0.5 font-mono text-base font-semibold text-[#38BDF8] tabular-nums">
                    {afterWpm !== null
                      ? `${afterWpm} WPM · ${effectiveAfterSec}s`
                      : 'Ready to time'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleToggleTimer}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] ${
                    isTiming
                      ? 'bg-[#FB7185] text-[#090D16] hover:bg-rose-300'
                      : 'border border-white/15 bg-white/5 text-[#F8FAFC] hover:bg-white/10'
                  }`}
                >
                  {isTiming ? (
                    <>
                      <Square className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="font-mono tabular-nums">
                        Stop Timer ({liveSec}s)
                      </span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {adaptiveDurationSec ? 'Re-Time Reading' : 'Start Reading Timer'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right / Control Deck: 5 Sleek Pill Switches */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="rounded-2xl border border-white/10 bg-[#111827]/80 p-6 shadow-2xl backdrop-blur-md">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
                  Adaptive Controls
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Pre-selected from your Screen 3 eye report
                </p>
              </div>
              <button
                type="button"
                onClick={() => onChangeSettings({ ...recommendedSettings })}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#38BDF8] hover:underline whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Auto-fit</span>
              </button>
            </div>

            <div className="mt-4 divide-y divide-white/10">
              {toggleItems.map((item) => {
                const enabled = settings[item.key];
                const wasAuto = recommendedSettings[item.key];

                return (
                  <div
                    key={item.key}
                    className="flex items-start justify-between gap-4 py-3.5 first:pt-1 last:pb-1"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#F8FAFC]">
                        {item.label}
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#94A3B8]">
                        {item.detail}
                      </p>
                      {wasAuto && (
                        <span className="mt-1 inline-block text-[11px] font-medium text-[#F59E0B]">
                          Recommended from report
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      aria-label={item.label}
                      onClick={() => toggleSetting(item.key)}
                      className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] ${
                        enabled
                          ? 'border-[#38BDF8]/50 bg-[#38BDF8] shadow-[0_0_12px_rgba(56,189,248,0.4)]'
                          : 'border-white/15 bg-white/10'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full shadow-sm transition-transform duration-150 ${
                          enabled
                            ? 'translate-x-6 bg-[#090D16]'
                            : 'translate-x-1 bg-[#F8FAFC]'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenTeacherView}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#38BDF8] px-5 py-3.5 text-sm font-semibold text-[#090D16] shadow-[0_0_20px_rgba(56,189,248,0.28)] transition-all duration-150 hover:bg-[#7DD3FC] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
          >
            <span>Open Teacher View</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </aside>
      </div>
    </section>
  );
};
