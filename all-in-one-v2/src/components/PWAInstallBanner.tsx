import React, { useState } from 'react';
import { CloudOff, Download, RefreshCw, Share, Smartphone, Wifi, WifiOff, X } from 'lucide-react';
import { toast } from 'sonner';
import { usePWAInstall } from '@/src/lib/usePWAInstall';
import { useAppStore } from '@/src/store/AppStore';

export function PWAInstallButton({
  variant = 'compact',
}: {
  variant?: 'compact' | 'full';
}) {
  const { canInstall, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [iosHelpOpen, setIosHelpOpen] = useState(false);

  if (isInstalled || !canInstall) return null;

  const handleClick = async () => {
    const result = await promptInstall();
    if (result === 'accepted') {
      toast.success('GanacsiPro installed on your device!');
    } else if (result === 'ios') {
      setIosHelpOpen(true);
    } else if (result === 'unavailable') {
      toast.info('Use your browser menu → "Install App" or "Add to Home Screen".');
    }
  };

  return (
    <>
      {variant === 'compact' ? (
        <button
          type="button"
          onClick={handleClick}
          title="Install GanacsiPro App"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/15 text-primary text-xs font-bold transition-colors cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Install App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="w-full py-3 px-4 rounded-xl bg-primary text-primary-foreground text-sm font-bold flex items-center justify-center gap-2 shadow-sm press cursor-pointer"
        >
          <Smartphone className="h-4 w-4" />
          {isIOS ? 'Add GanacsiPro to Home Screen' : 'Install GanacsiPro App (Offline POS)'}
        </button>
      )}

      {iosHelpOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-card border border-border p-5 shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-heading font-bold text-base text-foreground">Install on iPhone / iPad</div>
              <button
                type="button"
                onClick={() => setIosHelpOpen(false)}
                className="p-1 rounded-lg hover:bg-muted text-muted-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Safari installs web apps directly from the Share sheet so GanacsiPro launches full-screen and works offline:
            </p>
            <ol className="text-xs text-foreground space-y-2 list-decimal list-inside">
              <li>
                Tap the <Share className="inline h-3.5 w-3.5 text-primary mx-0.5" /> <strong>Share</strong> button in Safari&apos;s toolbar.
              </li>
              <li>
                Scroll down and choose <strong>Add to Home Screen</strong>.
              </li>
              <li>Tap <strong>Add</strong> in the top-right corner.</li>
            </ol>
            <button
              type="button"
              onClick={() => setIosHelpOpen(false)}
              className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineSyncStatusBar({ compact = false }: { compact?: boolean }) {
  const { isOnline } = usePWAInstall();
  const { pendingSyncCount, isSyncingQueue, flushOfflineQueue } = useAppStore();

  if (isOnline && pendingSyncCount === 0) return null;

  if (compact) {
    return (
      <button
        type="button"
        onClick={() => {
          if (isOnline && pendingSyncCount > 0) {
            void flushOfflineQueue();
          }
        }}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
          !isOnline
            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
            : 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30'
        }`}
        title={
          !isOnline
            ? 'Offline POS mode active — sales are saved locally and queued'
            : `${pendingSyncCount} offline transaction(s) waiting to sync`
        }
      >
        {!isOnline ? <WifiOff className="h-3.5 w-3.5" /> : <RefreshCw className={`h-3.5 w-3.5 ${isSyncingQueue ? 'animate-spin' : ''}`} />}
        {!isOnline ? (
          <span>Offline POS{pendingSyncCount > 0 ? ` · ${pendingSyncCount} queued` : ''}</span>
        ) : (
          <span>{isSyncingQueue ? 'Syncing...' : `Sync ${pendingSyncCount} queued`}</span>
        )}
      </button>
    );
  }

  return (
    <div
      className={`px-3.5 py-2 rounded-xl border flex items-center justify-between gap-3 text-xs ${
        !isOnline
          ? 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-200'
          : 'bg-sky-50 border-sky-200 text-sky-900 dark:bg-sky-950/40 dark:border-sky-800 dark:text-sky-200'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        {!isOnline ? <CloudOff className="h-4 w-4 shrink-0" /> : <Wifi className="h-4 w-4 shrink-0" />}
        <div className="min-w-0">
          <div className="font-bold truncate">
            {!isOnline
              ? 'Offline Mode — POS & Stock Active'
              : `${pendingSyncCount} Offline Transaction${pendingSyncCount === 1 ? '' : 's'} Ready to Sync`}
          </div>
          <div className="text-[11px] opacity-85 truncate">
            {!isOnline
              ? `Sales saved safely on device.${pendingSyncCount > 0 ? ` ${pendingSyncCount} queued for cloud sync.` : ''}`
              : 'Connection restored. Syncing queued records to Supabase.'}
          </div>
        </div>
      </div>
      {isOnline && pendingSyncCount > 0 && (
        <button
          type="button"
          disabled={isSyncingQueue}
          onClick={() => void flushOfflineQueue()}
          className="px-2.5 py-1 rounded-lg bg-sky-600 text-white font-bold text-[11px] shrink-0 flex items-center gap-1"
        >
          <RefreshCw className={`h-3 w-3 ${isSyncingQueue ? 'animate-spin' : ''}`} />
          Sync Now
        </button>
      )}
    </div>
  );
}
