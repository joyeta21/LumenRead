import React from 'react';
import { Eye, Monitor } from 'lucide-react';

export type AppStep = 'setup' | 'read' | 'report' | 'adaptive' | 'teacher';

interface TopBarProps {
  currentStep: AppStep;
  onNavigate: (step: AppStep) => void;
  demoMode: boolean;
  onToggleDemoMode: () => void;
  hasReport: boolean;
}

const NAV_STEPS: Array<{ id: AppStep; label: string }> = [
  { id: 'setup', label: '1. Setup' },
  { id: 'read', label: '2. Read' },
  { id: 'report', label: '3. Eye Report' },
  { id: 'adaptive', label: '4. Adaptive Reader' },
  { id: 'teacher', label: 'Teacher View' },
];

export const TopBar: React.FC<TopBarProps> = ({
  currentStep,
  onNavigate,
  demoMode,
  onToggleDemoMode,
  hasReport,
}) => {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-white/10 bg-[#090D16]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate('setup')}
          className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
        >
          <span className="text-[#F59E0B]">Lumen</span>
          <span className="text-[#F8FAFC]">Read</span>
        </button>

        <nav
          aria-label="Reading check progress"
          className="flex items-center gap-1 overflow-x-auto sm:gap-5"
        >
          {NAV_STEPS.map((step) => {
            const isActive = currentStep === step.id;
            const requiresReport =
              (step.id === 'report' || step.id === 'adaptive' || step.id === 'teacher') &&
              !hasReport;

            return (
              <button
                key={step.id}
                type="button"
                onClick={() => onNavigate(step.id)}
                aria-current={isActive ? 'step' : undefined}
                title={
                  requiresReport
                    ? 'Uses simulated sample data if reading check has not finished yet'
                    : undefined
                }
                className={`relative px-2 py-1.5 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] ${
                  isActive
                    ? 'text-[#38BDF8]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {step.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-2 -bottom-[15px] h-0.5 bg-[#38BDF8] shadow-[0_0_10px_rgba(56,189,248,0.65)]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            role="switch"
            aria-checked={demoMode}
            onClick={onToggleDemoMode}
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] ${
              demoMode
                ? 'border-[#38BDF8]/30 bg-[#38BDF8]/10 text-[#38BDF8] hover:bg-[#38BDF8]/15'
                : 'border-white/15 bg-white/5 text-[#F8FAFC] hover:bg-white/10'
            }`}
          >
            {demoMode ? (
              <Monitor className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{demoMode ? 'Demo Mode: Simulated Gaze' : 'Webcam Mode: Active'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
