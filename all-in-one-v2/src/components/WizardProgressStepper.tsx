import React from 'react';
import { Check } from 'lucide-react';
import { WIZARD_STEPS } from '@/src/lib/businessWizardSession';

interface WizardProgressStepperProps {
  currentStep: number;
  completedSteps?: number[];
  maxStepReached?: number;
  onSelectStep?: (step: number) => void;
  variant?: 'full' | 'compact';
}

const STEP_FILL_WIDTHS: Record<number, string> = {
  1: 'w-0',
  2: 'w-1/6',
  3: 'w-2/6',
  4: 'w-3/6',
  5: 'w-4/6',
  6: 'w-5/6',
  7: 'w-full',
};

export function WizardProgressStepper({
  currentStep,
  completedSteps = [],
  maxStepReached = currentStep,
  onSelectStep,
  variant = 'full',
}: WizardProgressStepperProps) {
  const clampedStep = Math.min(7, Math.max(1, currentStep));
  const progressPct = Math.round(((clampedStep - 1) / 6) * 100);
  const currentMeta = WIZARD_STEPS[clampedStep - 1] || WIZARD_STEPS[0];
  const fillWidthClass = STEP_FILL_WIDTHS[clampedStep] || 'w-0';

  const canJumpTo = (stepNum: number) =>
    Boolean(onSelectStep) && (stepNum <= maxStepReached || completedSteps.includes(stepNum) || stepNum < clampedStep);

  if (variant === 'compact') {
    return (
      <div className="w-full space-y-2.5" aria-label="Business setup progress">
        <div className="flex items-center justify-between gap-2 text-[11.5px]">
          <span className="font-bold text-foreground truncate">
            {currentMeta.step}. {currentMeta.shortLabel}
          </span>
          <span className="font-semibold text-muted-foreground tabular-nums shrink-0">
            Step {clampedStep} of 7
          </span>
        </div>

        <div className="relative flex items-center justify-between gap-1">
          <div className="absolute left-3.5 right-3.5 top-1/2 -translate-y-1/2 h-[2px] bg-border rounded-full pointer-events-none overflow-hidden">
            <div className={`h-full bg-primary rounded-full transition-all duration-300 ${fillWidthClass}`} />
          </div>

          {WIZARD_STEPS.map((item) => {
            const isActive = item.step === clampedStep;
            const isCompleted = completedSteps.includes(item.step) || item.step < clampedStep;
            const clickable = canJumpTo(item.step);

            return (
              <button
                key={item.step}
                type="button"
                disabled={!clickable}
                onClick={() => clickable && onSelectStep?.(item.step)}
                aria-current={isActive ? 'step' : undefined}
                aria-label={`Step ${item.step}: ${item.shortLabel}`}
                className={`relative z-10 w-7 h-7 rounded-full text-[11px] font-bold tabular-nums flex items-center justify-center transition-all shrink-0 ${
                  isActive
                    ? 'bg-primary text-primary-foreground ring-4 ring-primary/15 shadow-xs'
                    : isCompleted
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-card border border-border text-muted-foreground'
                } ${clickable ? 'cursor-pointer hover:opacity-90' : 'cursor-default'}`}
              >
                {isCompleted && !isActive ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : item.step}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <nav className="w-full space-y-3" aria-label="Create business progress">
      <div className="flex items-center justify-between gap-4 text-xs">
        <div className="text-muted-foreground">
          <span className="font-semibold text-foreground">Step {clampedStep} of 7</span>
          <span className="mx-2 text-border" aria-hidden="true">·</span>
          <span>{currentMeta.title}</span>
        </div>
        <div className="font-mono text-xs font-medium text-muted-foreground tabular-nums shrink-0">
          {progressPct}% complete
        </div>
      </div>

      {/* Desktop 7-step horizontal visual stepper */}
      <div className="hidden md:grid grid-cols-7 gap-2 relative pt-1">
        <div className="absolute left-[7%] right-[7%] top-[19px] h-[2px] bg-border rounded-full pointer-events-none overflow-hidden">
          <div className={`h-full bg-primary rounded-full transition-all duration-300 ${fillWidthClass}`} />
        </div>

        {WIZARD_STEPS.map((item) => {
          const isActive = item.step === clampedStep;
          const isCompleted = completedSteps.includes(item.step) || item.step < clampedStep;
          const clickable = canJumpTo(item.step);

          return (
            <button
              key={item.step}
              type="button"
              disabled={!clickable}
              onClick={() => clickable && onSelectStep?.(item.step)}
              aria-current={isActive ? 'step' : undefined}
              className={`group relative z-10 flex flex-col items-center text-center gap-2 focus:outline-none ${
                clickable ? 'cursor-pointer' : 'cursor-default'
              }`}
            >
              <span
                className={`w-9 h-9 rounded-full text-xs font-bold tabular-nums flex items-center justify-center transition-all ${
                  isActive
                    ? 'bg-primary text-primary-foreground ring-4 ring-primary/15 shadow-sm'
                    : isCompleted
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-card border border-border text-muted-foreground'
                } ${clickable && !isActive ? 'group-hover:ring-4 group-hover:ring-primary/10' : ''}`}
              >
                {isCompleted && !isActive ? <Check className="w-4 h-4 stroke-[2.5]" /> : item.step}
              </span>
              <span
                className={`text-xs leading-tight whitespace-nowrap ${
                  isActive
                    ? 'font-bold text-foreground'
                    : isCompleted
                      ? 'font-semibold text-foreground/85'
                      : 'font-medium text-muted-foreground'
                }`}
              >
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </div>

      {/* Small-screen horizontal visual stepper */}
      <div className="md:hidden">
        <div className="relative flex items-center justify-between gap-1">
          <div className="absolute left-3.5 right-3.5 top-1/2 -translate-y-1/2 h-[2px] bg-border rounded-full pointer-events-none overflow-hidden">
            <div className={`h-full bg-primary rounded-full transition-all duration-300 ${fillWidthClass}`} />
          </div>
          {WIZARD_STEPS.map((item) => {
            const isActive = item.step === clampedStep;
            const isCompleted = completedSteps.includes(item.step) || item.step < clampedStep;
            const clickable = canJumpTo(item.step);
            return (
              <button
                key={item.step}
                type="button"
                disabled={!clickable}
                onClick={() => clickable && onSelectStep?.(item.step)}
                aria-current={isActive ? 'step' : undefined}
                aria-label={`Step ${item.step}: ${item.shortLabel}`}
                className={`relative z-10 w-7 h-7 rounded-full text-[11px] font-bold tabular-nums flex items-center justify-center transition-all ${
                  isActive
                    ? 'bg-primary text-primary-foreground ring-4 ring-primary/15'
                    : isCompleted
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-card border border-border text-muted-foreground'
                } ${clickable ? 'cursor-pointer' : 'cursor-default'}`}
              >
                {isCompleted && !isActive ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : item.step}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
