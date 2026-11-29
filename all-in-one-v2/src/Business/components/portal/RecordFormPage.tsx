import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { BizButton, PageHeader } from '@/src/Business/components/ui/Primitives';

export function RecordFormPage({
  kicker,
  title,
  subtitle,
  backTo,
  backLabel = 'Back',
  onSubmit,
  submitLabel = 'Save record',
  children,
}: {
  kicker: string;
  title: string;
  subtitle: string;
  backTo: string;
  backLabel?: string;
  onSubmit: (e: React.FormEvent) => void;
  submitLabel?: string;
  children: React.ReactNode;
}) {
  const navigate = useNavigate();

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <PageHeader
        kicker={kicker}
        title={title}
        subtitle={subtitle}
        actions={
          <BizButton variant="outline" onClick={() => navigate(backTo)}>
            <ArrowLeft className="h-4 w-4" />
            {backLabel}
          </BizButton>
        }
      />

      <form onSubmit={onSubmit} className="gp-card p-6 space-y-6">
        {children}

        <div className="pt-4 border-t border-border flex items-center justify-end gap-3">
          <BizButton variant="outline" onClick={() => navigate(backTo)}>
            Cancel
          </BizButton>
          <BizButton type="submit">{submitLabel}</BizButton>
        </div>
      </form>
    </div>
  );
}
