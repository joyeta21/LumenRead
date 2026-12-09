import { useMemo, useState } from 'react';
import { AdaptiveReader } from './components/AdaptiveReader';
import { EyePathReport } from './components/EyePathReport';
import { ReadingCheck } from './components/ReadingCheck';
import { SetupCalibration } from './components/SetupCalibration';
import { TeacherView } from './components/TeacherView';
import { TopBar, type AppStep } from './components/TopBar';
import {
  createEyeTracker,
  generateSimulatedReadingSession,
  recommendAdaptiveSettings,
  type AdaptiveSettings,
  type ReadingSessionReport,
} from './utils/eyeTracker';

export default function App() {
  const [currentStep, setCurrentStep] = useState<AppStep>('setup');
  const [demoMode, setDemoMode] = useState<boolean>(true);
  const [report, setReport] = useState<ReadingSessionReport | null>(null);
  const [adaptiveDurationSec, setAdaptiveDurationSec] = useState<number | null>(
    null
  );

  const tracker = useMemo(() => createEyeTracker({ demoMode: true }), []);

  const fallbackReport = useMemo(
    () => generateSimulatedReadingSession(26),
    []
  );
  const activeReport = report ?? fallbackReport;

  const recommendedSettings = useMemo(
    () => recommendAdaptiveSettings(activeReport),
    [activeReport]
  );

  const [adaptiveSettings, setAdaptiveSettings] = useState<AdaptiveSettings>(
    () => recommendAdaptiveSettings(fallbackReport)
  );

  const handleToggleDemoMode = () => {
    const nextDemo = !demoMode;
    setDemoMode(nextDemo);
    tracker.setDemoMode(nextDemo);
  };

  const handleEnableDemoMode = () => {
    setDemoMode(true);
    tracker.setDemoMode(true);
  };

  const handleCalibrationComplete = () => {
    setCurrentStep('read');
  };

  const handleFinishReading = (sessionReport: ReadingSessionReport) => {
    setReport(sessionReport);
    setAdaptiveSettings(recommendAdaptiveSettings(sessionReport));
    setAdaptiveDurationSec(null);
    setCurrentStep('report');
  };

  const handleFixMyText = () => {
    setAdaptiveSettings(recommendAdaptiveSettings(activeReport));
    setCurrentStep('adaptive');
  };

  const handleNavigate = (step: AppStep) => {
    if ((step === 'adaptive' || step === 'teacher') && !report) {
      setAdaptiveSettings(recommendAdaptiveSettings(fallbackReport));
    }
    setCurrentStep(step);
  };

  const handleStartNewCheck = () => {
    setReport(null);
    setAdaptiveDurationSec(null);
    tracker.clearCalibration();
    setCurrentStep('setup');
  };

  return (
    <div className="lumen-ambient-bg min-h-screen text-[#F8FAFC] flex flex-col">
      <TopBar
        currentStep={currentStep}
        onNavigate={handleNavigate}
        demoMode={demoMode}
        onToggleDemoMode={handleToggleDemoMode}
        hasReport={report !== null}
      />

      <main className="flex-1">
        {currentStep === 'setup' && (
          <SetupCalibration
            demoMode={demoMode}
            tracker={tracker}
            onCalibrationComplete={handleCalibrationComplete}
            onEnableDemoMode={handleEnableDemoMode}
          />
        )}

        {currentStep === 'read' && (
          <ReadingCheck
            demoMode={demoMode}
            tracker={tracker}
            onFinishReading={handleFinishReading}
          />
        )}

        {currentStep === 'report' && (
          <EyePathReport
            report={activeReport}
            onFixMyText={handleFixMyText}
          />
        )}

        {currentStep === 'adaptive' && (
          <AdaptiveReader
            report={activeReport}
            settings={adaptiveSettings}
            recommendedSettings={recommendedSettings}
            onChangeSettings={setAdaptiveSettings}
            adaptiveDurationSec={adaptiveDurationSec}
            onSaveAdaptiveDuration={setAdaptiveDurationSec}
            onOpenTeacherView={() => setCurrentStep('teacher')}
          />
        )}

        {currentStep === 'teacher' && (
          <TeacherView
            demoMode={demoMode}
            report={activeReport}
            settings={adaptiveSettings}
            adaptiveDurationSec={adaptiveDurationSec}
            onStartNewCheck={handleStartNewCheck}
          />
        )}
      </main>
    </div>
  );
}
