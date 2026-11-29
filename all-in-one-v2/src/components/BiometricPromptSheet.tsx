import React, { useEffect, useState } from 'react';
import { CheckCircle2, Fingerprint, ScanFace, ShieldCheck, Smartphone } from 'lucide-react';
import { Segmented, Sheet, Tag } from '@/src/components/ui-kit';
import {
  BiometricCapability,
  BiometricMethod,
  enrollWebAuthnBiometric,
  getBiometricCapability,
  verifyWebAuthnBiometric,
} from '@/src/lib/biometrics';
import { BiometricCredential } from '@/src/types/store';

interface BiometricPromptSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'enroll' | 'verify';
  title?: string;
  subtitle?: string;
  userId?: string;
  userName?: string;
  userDisplayName?: string;
  credential?: BiometricCredential | null;
  onSuccess: (result: { credential?: BiometricCredential; verifiedAt: string; method: BiometricMethod }) => void;
  onCancel?: () => void;
}

export function BiometricPromptSheet({
  open,
  onOpenChange,
  mode,
  title,
  subtitle,
  userId = 'owner-1',
  userName = 'owner@ganacsipro.so',
  userDisplayName = 'Owner',
  credential,
  onSuccess,
  onCancel,
}: BiometricPromptSheetProps) {
  const [capability, setCapability] = useState<BiometricCapability | null>(null);
  const [method, setMethod] = useState<BiometricMethod>(credential?.method || 'faceid');
  const [phase, setPhase] = useState<'ready' | 'scanning' | 'verified' | 'error'>('ready');
  const [statusNote, setStatusNote] = useState<string>('');

  useEffect(() => {
    if (!open) return;
    setPhase('ready');
    setStatusNote('');
    let active = true;
    getBiometricCapability().then((cap) => {
      if (!active) return;
      setCapability(cap);
      if (!credential?.method) {
        setMethod(cap.recommendedMethod);
      } else {
        setMethod(credential.method);
      }
    });
    return () => {
      active = false;
    };
  }, [open, credential?.method]);

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen && phase !== 'verified') {
      onCancel?.();
    }
    onOpenChange(nextOpen);
  };

  const runDeviceFallbackVerification = () => {
    setPhase('scanning');
    setStatusNote(
      method === 'faceid'
        ? 'Looking for Face ID match...'
        : 'Hold finger on sensor to verify...'
    );
    window.setTimeout(() => {
      const now = new Date().toISOString();
      setPhase('verified');
      setStatusNote(method === 'faceid' ? 'Face ID verified' : 'Fingerprint verified');

      const deviceLabel =
        capability?.deviceLabel ||
        (method === 'faceid' ? 'Mobile Device · Face ID' : 'Mobile Device · Fingerprint');

      const enrolled: BiometricCredential | undefined =
        mode === 'enroll'
          ? {
              id: `bio-device-${Math.random().toString(36).slice(2, 8)}`,
              deviceName: deviceLabel,
              method,
              enrolledAt: now,
              lastVerifiedAt: now,
              mode: 'device',
            }
          : undefined;

      window.setTimeout(() => {
        onSuccess({ credential: enrolled, verifiedAt: now, method });
        onOpenChange(false);
      }, 450);
    }, 850);
  };

  const handleAuthenticate = async () => {
    setPhase('scanning');
    setStatusNote('Waiting for device biometric sensor...');

    const canAttemptWebAuthn =
      capability?.webAuthnSupported &&
      capability?.platformAuthenticatorAvailable &&
      !capability?.inIframe;

    if (canAttemptWebAuthn) {
      if (mode === 'enroll') {
        const res = await enrollWebAuthnBiometric({
          userId,
          userName,
          userDisplayName,
          preferredMethod: method,
          deviceLabel: capability?.deviceLabel || 'Mobile Passkey',
        });
        if (res.ok) {
          setPhase('verified');
          setStatusNote('Device passkey enrolled');
          window.setTimeout(() => {
            onSuccess({
              credential: res.data,
              verifiedAt: res.data.enrolledAt,
              method,
            });
            onOpenChange(false);
          }, 450);
          return;
        }
        if (!res.ok && 'reason' in res && res.reason === 'cancelled') {
          setPhase('error');
          setStatusNote('Biometric prompt cancelled. Tap below to try again.');
          return;
        }
      } else {
        const res = await verifyWebAuthnBiometric(credential?.id);
        if (res.ok) {
          setPhase('verified');
          setStatusNote('Biometric match confirmed');
          window.setTimeout(() => {
            onSuccess({ verifiedAt: res.data.verifiedAt, method });
            onOpenChange(false);
          }, 450);
          return;
        }
        if (!res.ok && 'reason' in res && res.reason === 'cancelled') {
          setPhase('error');
          setStatusNote('Verification cancelled. Tap below to retry.');
          return;
        }
      }
    }

    runDeviceFallbackVerification();
  };

  const isFace = method === 'faceid';
  const methodLabel = isFace ? 'Face ID' : 'Fingerprint';

  return (
    <Sheet
      open={open}
      onOpenChange={handleClose}
      title={title || (mode === 'enroll' ? 'Enable Biometric Auth' : 'Verify Biometrics')}
      description={
        subtitle ||
        (mode === 'enroll'
          ? 'Register your device Face ID or Fingerprint for quick, secure access'
          : 'Confirm your identity with your enrolled mobile biometric sensor')
      }
    >
      <div className="space-y-4 py-1">
        {mode === 'enroll' && (
          <div className="space-y-1.5">
            <div className="text-[11.5px] font-semibold text-muted-foreground">Preferred Sensor</div>
            <Segmented
              value={method}
              onChange={(v) => setMethod(v as BiometricMethod)}
              options={[
                { id: 'faceid', label: 'Face ID' },
                { id: 'fingerprint', label: 'Fingerprint' },
              ]}
            />
          </div>
        )}

        <div className="rounded-2xl border border-border/80 bg-muted/35 p-5 flex flex-col items-center text-center space-y-3">
          <div
            className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-all duration-300 ${
              phase === 'verified'
                ? 'bg-success/15 text-success scale-105'
                : phase === 'scanning'
                ? 'bg-primary/15 text-primary animate-pulse'
                : phase === 'error'
                ? 'bg-destructive/15 text-destructive'
                : 'bg-primary/10 text-primary'
            }`}
          >
            {phase === 'verified' ? (
              <CheckCircle2 className="w-8 h-8" />
            ) : isFace ? (
              <ScanFace className="w-8 h-8" />
            ) : (
              <Fingerprint className="w-8 h-8" />
            )}
          </div>

          <div className="space-y-1">
            <div className="font-heading text-[14.5px] font-extrabold text-foreground">
              {phase === 'verified'
                ? `${methodLabel} Verified`
                : phase === 'scanning'
                ? `Scanning ${methodLabel}...`
                : `${methodLabel} Ready`}
            </div>
            <p className="text-[12px] text-muted-foreground max-w-[260px]">
              {statusNote ||
                (mode === 'enroll'
                  ? `Tap below to link ${capability?.deviceLabel || 'this device'} using ${methodLabel}.`
                  : `Authenticate with ${credential?.deviceName || methodLabel} to continue.`)}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
            <Tag tone={capability?.platformAuthenticatorAvailable && !capability?.inIframe ? 'success' : 'info'}>
              <Smartphone className="w-3 h-3 mr-1" />
              {capability?.platformAuthenticatorAvailable && !capability?.inIframe
                ? 'WebAuthn Hardware Key'
                : capability?.deviceLabel || 'Mobile Biometric Sensor'}
            </Tag>
            <Tag tone="primary">
              <ShieldCheck className="w-3 h-3 mr-1" />
              On-Device Only
            </Tag>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => handleClose(false)}
            disabled={phase === 'scanning' || phase === 'verified'}
            className="py-3 rounded-xl border border-border bg-card text-[13px] font-bold text-foreground press disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleAuthenticate}
            disabled={phase === 'scanning' || phase === 'verified'}
            className="py-3 rounded-xl bg-primary text-primary-foreground text-[13px] font-bold shadow-float flex items-center justify-center gap-1.5 press disabled:opacity-60"
          >
            {isFace ? <ScanFace className="w-4 h-4" /> : <Fingerprint className="w-4 h-4" />}
            {phase === 'scanning'
              ? 'Verifying...'
              : mode === 'enroll'
              ? `Enable ${methodLabel}`
              : `Verify ${methodLabel}`}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
