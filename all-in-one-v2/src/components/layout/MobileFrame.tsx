import React from 'react';

export function MobileFrame({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="min-h-[100dvh] bg-[#F7F8FA] dark:bg-[#0A0C10]">
      <div
        className={`mx-auto max-w-[430px] min-h-[100dvh] bg-background app-surface flex flex-col relative sm:shadow-[0_0_80px_rgba(23,32,51,0.10)] ${className}`}
      >
        {children}
      </div>
    </div>
  );
}
