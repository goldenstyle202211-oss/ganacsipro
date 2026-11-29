import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle, Camera, Flashlight, Package, RefreshCw, ScanBarcode, Search, ShoppingBag,
} from 'lucide-react';
import { Sheet, Pill, TextInput } from '@/src/components/ui-kit';
import { Product } from '@/src/types/store';

interface BarcodeDetectorResult {
  rawValue?: string;
}

interface BarcodeDetectorInstance {
  detect: (source: HTMLVideoElement) => Promise<BarcodeDetectorResult[]>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorInstance;
}

const SUPPORTED_FORMATS = [
  'ean_13',
  'ean_8',
  'upc_a',
  'upc_e',
  'code_128',
  'code_39',
  'code_93',
  'itf',
  'codabar',
  'qr_code',
];

export interface BarcodeScannerSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: Product[];
  money: (amount: number) => string;
  onAddToPos?: (product: Product) => void;
  onViewProduct?: (product: Product) => void;
  onFilterSalesByProduct?: (product: Product) => void;
  matchingSalesCount?: (product: Product) => number;
}

export function BarcodeScannerSheet({
  open,
  onOpenChange,
  products,
  money,
  onAddToPos,
  onViewProduct,
  onFilterSalesByProduct,
  matchingSalesCount,
}: BarcodeScannerSheetProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const detectorRef = useRef<BarcodeDetectorInstance | null>(null);

  const [cameraState, setCameraState] = useState<'idle' | 'starting' | 'active' | 'error'>('idle');
  const [cameraError, setCameraError] = useState<string>('');
  const [detectorSupported, setDetectorSupported] = useState<boolean>(false);
  const [torchSupported, setTorchSupported] = useState<boolean>(false);
  const [torchOn, setTorchOn] = useState<boolean>(false);

  const [manualCode, setManualCode] = useState<string>('');
  const [scannedCode, setScannedCode] = useState<string>('');
  const [matchedProduct, setMatchedProduct] = useState<Product | null>(null);
  const [notFoundCode, setNotFoundCode] = useState<string>('');

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  const lookupCode = useCallback(
    (raw: string) => {
      const clean = raw.trim();
      if (!clean) return;
      const lower = clean.toLowerCase();

      const exact =
        products.find((p) => p.barcode?.trim().toLowerCase() === lower) ||
        products.find((p) => p.sku?.trim().toLowerCase() === lower) ||
        products.find((p) =>
          (p.variants || []).some((v) => v.sku?.trim().toLowerCase() === lower)
        );

      const partial =
        exact ||
        products.find(
          (p) =>
            (p.barcode && p.barcode.toLowerCase().includes(lower)) ||
            (p.sku && p.sku.toLowerCase().includes(lower)) ||
            p.name.toLowerCase().includes(lower)
        );

      setScannedCode(clean);
      setManualCode(clean);
      if (partial) {
        setMatchedProduct(partial);
        setNotFoundCode('');
        stopCamera();
        setCameraState('idle');
      } else {
        setMatchedProduct(null);
        setNotFoundCode(clean);
      }
    },
    [products, stopCamera]
  );

  const startCamera = useCallback(async () => {
    stopCamera();
    setMatchedProduct(null);
    setNotFoundCode('');
    setCameraError('');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraState('error');
      setCameraError('Camera access is not available in this browser. Enter a barcode or SKU below.');
      return;
    }

    setCameraState('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack && typeof videoTrack.getCapabilities === 'function') {
        const caps = videoTrack.getCapabilities() as MediaTrackCapabilities & { torch?: boolean };
        setTorchSupported(Boolean(caps?.torch));
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }

      const DetectorCtor = (window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor })
        .BarcodeDetector;

      if (DetectorCtor) {
        try {
          detectorRef.current = new DetectorCtor({ formats: SUPPORTED_FORMATS });
          setDetectorSupported(true);
        } catch {
          detectorRef.current = new DetectorCtor();
          setDetectorSupported(true);
        }

        scanTimerRef.current = window.setInterval(async () => {
          const video = videoRef.current;
          const detector = detectorRef.current;
          if (!video || !detector || video.readyState < 2) return;
          try {
            const barcodes = await detector.detect(video);
            const firstVal = barcodes.find((b) => b.rawValue && b.rawValue.trim())?.rawValue;
            if (firstVal) {
              lookupCode(firstVal);
            }
          } catch {
            // ignore transient frame read errors
          }
        }, 250);
      } else {
        setDetectorSupported(false);
      }

      setCameraState('active');
    } catch (err) {
      stopCamera();
      setCameraState('error');
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Camera permission was denied. Allow camera access or enter a barcode manually below.'
          : err instanceof Error && err.name === 'NotFoundError'
          ? 'No camera device found. Enter a barcode or SKU manually below.'
          : 'Unable to open camera. Enter a barcode or SKU manually below.';
      setCameraError(msg);
    }
  }, [lookupCode, stopCamera]);

  useEffect(() => {
    if (open) {
      setScannedCode('');
      setManualCode('');
      setMatchedProduct(null);
      setNotFoundCode('');
      void startCamera();
    } else {
      stopCamera();
      setCameraState('idle');
    }
    return () => {
      stopCamera();
    };
  }, [open, startCamera, stopCamera]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      // ignore if unsupported by hardware
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    lookupCode(manualCode);
  };

  const salesHits = matchedProduct && matchingSalesCount ? matchingSalesCount(matchedProduct) : 0;

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Scan Product Barcode"
      description="Point your camera at a barcode or search by code for quick product lookup."
    >
      <div className="space-y-4">
        {/* Live Camera Viewfinder (shown while scanning or when no product locked yet) */}
        {!matchedProduct && (
          <div className="relative rounded-2xl overflow-hidden bg-slate-950 border border-border aspect-[4/3] flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraState === 'active' ? 'opacity-100' : 'opacity-0'}`}
            />

            {/* Reticle overlay */}
            {cameraState === 'active' && (
              <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
                <div className="w-[72%] h-[46%] rounded-2xl border-2 border-primary/90 shadow-[0_0_0_9999px_rgba(2,6,23,0.45)] relative">
                  <div className="absolute inset-x-3 top-1/2 h-0.5 bg-primary/80 animate-pulse" />
                </div>
                <span className="mt-4 px-3 py-1 rounded-full bg-slate-900/80 text-white text-[11px] font-semibold backdrop-blur-xs">
                  {detectorSupported
                    ? 'Align barcode inside the frame'
                    : 'Camera preview active · enter code below'}
                </span>
              </div>
            )}

            {/* Torch button */}
            {cameraState === 'active' && torchSupported && (
              <button
                type="button"
                onClick={toggleTorch}
                aria-label="Toggle flashlight"
                className={`absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-md transition-colors ${
                  torchOn ? 'bg-amber-400 text-slate-950' : 'bg-slate-900/70 text-white'
                }`}
              >
                <Flashlight className="w-4 h-4" />
              </button>
            )}

            {/* Loading state */}
            {cameraState === 'starting' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/90">
                <Camera className="w-7 h-7 animate-pulse text-primary" />
                <span className="text-[12px] font-semibold">Starting camera...</span>
              </div>
            )}

            {/* Error state */}
            {cameraState === 'error' && (
              <div className="absolute inset-0 p-5 flex flex-col items-center justify-center text-center gap-2.5 bg-slate-950 text-white">
                <div className="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-400 flex items-center justify-center">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <p className="text-[12px] text-slate-300 leading-relaxed max-w-[280px]">
                  {cameraError}
                </p>
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="mt-1 px-3.5 py-2 rounded-full bg-primary text-primary-foreground text-[12px] font-bold inline-flex items-center gap-1.5 press"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Retry Camera
                </button>
              </div>
            )}
          </div>
        )}

        {/* Not Found Banner */}
        {notFoundCode && !matchedProduct && (
          <div className="p-3 rounded-2xl border border-amber-300/60 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-[12px] flex items-center justify-between gap-2">
            <span>
              No product matched barcode <strong className="font-mono">{notFoundCode}</strong>.
            </span>
            <button
              type="button"
              onClick={() => setNotFoundCode('')}
              className="text-[11px] font-bold underline shrink-0"
            >
              Clear
            </button>
          </div>
        )}

        {/* Matched Product Quick Lookup Card */}
        {matchedProduct && (
          <div className="rounded-2xl border border-primary/30 bg-card p-4 space-y-3.5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {matchedProduct.image ? (
                  <img
                    src={matchedProduct.image}
                    alt={matchedProduct.name}
                    className="w-12 h-12 rounded-xl object-cover border border-border shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center text-xl shrink-0">
                    {matchedProduct.emoji || <Package className="w-5 h-5" />}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="font-heading text-[14.5px] font-extrabold text-foreground truncate">
                    {matchedProduct.name}
                  </div>
                  <div className="text-[11.5px] text-muted-foreground truncate mt-0.5">
                    {matchedProduct.brand ? `${matchedProduct.brand} · ` : ''}
                    SKU: <span className="font-mono">{matchedProduct.sku || '—'}</span>
                  </div>
                  <div className="text-[11px] text-muted-foreground font-mono mt-0.5">
                    Barcode: {matchedProduct.barcode || scannedCode}
                  </div>
                </div>
              </div>
              <Pill
                status={
                  matchedProduct.status !== 'active'
                    ? 'inactive'
                    : matchedProduct.stock <= 0
                    ? 'cancelled'
                    : matchedProduct.stock <= (matchedProduct.reorderLevel || 5)
                    ? 'partial'
                    : 'paid'
                }
                label={
                  matchedProduct.status !== 'active'
                    ? 'Inactive'
                    : matchedProduct.stock <= 0
                    ? 'Out of stock'
                    : `${matchedProduct.stock} ${matchedProduct.unit || 'pc'}`
                }
              />
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/70">
              <div className="rounded-xl bg-muted/50 p-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Retail
                </div>
                <div className="tnum font-heading text-[14px] font-extrabold text-foreground mt-0.5">
                  {money(matchedProduct.price)}
                </div>
                <div className="text-[10px] text-muted-foreground">/{matchedProduct.unit || 'pc'}</div>
              </div>
              <div className="rounded-xl bg-muted/50 p-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Wholesale
                </div>
                <div className="tnum font-heading text-[14px] font-extrabold text-primary mt-0.5">
                  {money(matchedProduct.wholesalePrice || matchedProduct.price)}
                </div>
                <div className="text-[10px] text-muted-foreground">
                  {matchedProduct.wholesaleUnit
                    ? `${matchedProduct.unitsPerPack || 1} ${matchedProduct.unit}/${matchedProduct.wholesaleUnit}`
                    : `/${matchedProduct.unit || 'pc'}`}
                </div>
              </div>
              <div className="rounded-xl bg-muted/50 p-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Cost
                </div>
                <div className="tnum font-heading text-[14px] font-extrabold text-foreground mt-0.5">
                  {money(matchedProduct.purchasePrice)}
                </div>
                <div className="text-[10px] text-muted-foreground">
                  {salesHits} sale{salesHits === 1 ? '' : 's'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              {onAddToPos && (
                <button
                  type="button"
                  disabled={matchedProduct.status !== 'active' || matchedProduct.stock <= 0}
                  onClick={() => onAddToPos(matchedProduct)}
                  className="py-2.5 px-3 rounded-xl bg-primary text-primary-foreground text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 press"
                >
                  <ShoppingBag className="w-4 h-4" />
                  Sell in POS
                </button>
              )}
              {onFilterSalesByProduct && (
                <button
                  type="button"
                  onClick={() => onFilterSalesByProduct(matchedProduct)}
                  className="py-2.5 px-3 rounded-xl border border-border bg-background text-foreground text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 press"
                >
                  <Search className="w-4 h-4" />
                  Filter Sales ({salesHits})
                </button>
              )}
              {onViewProduct && (
                <button
                  type="button"
                  onClick={() => onViewProduct(matchedProduct)}
                  className="py-2.5 px-3 rounded-xl border border-border bg-background text-foreground text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 press"
                >
                  <Package className="w-4 h-4" />
                  Product Details
                </button>
              )}
              <button
                type="button"
                onClick={() => void startCamera()}
                className="py-2.5 px-3 rounded-xl border border-primary/40 bg-primary/5 text-primary text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 press"
              >
                <ScanBarcode className="w-4 h-4" />
                Scan Another
              </button>
            </div>
          </div>
        )}

        {/* Manual / Fallback Barcode Input */}
        <form onSubmit={handleManualSubmit} className="flex items-center gap-2">
          <div className="flex-1">
            <TextInput
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              leftIcon={<ScanBarcode className="w-4 h-4" />}
              placeholder="Or type barcode / SKU to lookup..."
            />
          </div>
          <button
            type="submit"
            className="h-11 px-4 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-[12.5px] font-bold shrink-0 press"
          >
            Lookup
          </button>
        </form>
      </div>
    </Sheet>
  );
}
