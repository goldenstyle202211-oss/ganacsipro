import React, { useRef, useState } from 'react';
import { Camera, Check, Loader2, Sparkles, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { aiApi, ScannedReceiptDto } from '@/src/lib/platformApi';
import { Product } from '@/src/types/store';

export interface ScannedPurchaseApplyPayload {
  supplierName: string;
  invoiceNumber: string;
  date: string;
  discount?: number;
  tax?: number;
  shipping?: number;
  notes: string;
  items: Array<{
    productId: string;
    name: string;
    qty: number;
    cost: number;
    unit?: string;
  }>;
}

function resizeImageToJpegBase64(file: File, maxDim = 1400): Promise<{ base64: string; mimeType: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        const base64 = dataUrl.split(',')[1] || '';
        resolve({ base64, mimeType: 'image/jpeg', dataUrl });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function fuzzyMatchProduct(name: string, products: Product[], sku?: string): Product | undefined {
  const skuClean = (sku || '').trim().toLowerCase();
  if (skuClean) {
    const skuHit = products.find(
      (p) => p.sku.toLowerCase() === skuClean || (p.barcode && p.barcode.toLowerCase() === skuClean)
    );
    if (skuHit) return skuHit;
  }
  const q = name.trim().toLowerCase();
  if (!q) return undefined;
  const exact = products.find((p) => p.name.toLowerCase() === q || p.sku.toLowerCase() === q);
  if (exact) return exact;
  const partial = products.find(
    (p) => p.name.toLowerCase().includes(q) || q.includes(p.name.toLowerCase())
  );
  if (partial) return partial;
  const words = q.split(/\s+/).filter((w) => w.length >= 3);
  if (words.length > 0) {
    return products.find((p) => words.some((w) => p.name.toLowerCase().includes(w)));
  }
  return undefined;
}

export function AiReceiptScannerModal({
  open,
  onClose,
  products,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  products: Product[];
  onApply: (payload: ScannedPurchaseApplyPayload) => void;
}) {
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [previewUrl, setPreviewUrl] = useState('');
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');
  const [extracted, setExtracted] = useState<ScannedReceiptDto | null>(null);
  const [rows, setRows] = useState<Array<{ productId: string; name: string; qty: number; cost: number; unit?: string }>>([]);

  if (!open) return null;

  const handleFileSelected = async (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload a receipt or invoice photo (JPG, PNG, WEBP).');
      return;
    }
    setError('');
    setScanning(true);
    try {
      const { base64, mimeType, dataUrl } = await resizeImageToJpegBase64(file);
      setPreviewUrl(dataUrl);
      const res = await aiApi.scanReceipt({
        imageBase64: base64,
        mimeType,
        catalogNames: products.slice(0, 60).map((p) => p.name),
      });
      setExtracted(res.extracted);
      setRows(
        (res.extracted.items || []).map((it) => {
          const matched = fuzzyMatchProduct(it.name, products, it.sku);
          return {
            productId: matched?.id || '',
            name: matched?.name || it.name,
            qty: Math.max(0.01, Number(it.qty) || 1),
            cost: Math.max(0, Number(it.unitCost) || matched?.purchasePrice || 0),
            unit: it.unit,
          };
        })
      );
      toast.success(`Scanned ${res.extracted.items.length} line item(s) from invoice!`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI invoice scan failed. Please sign in and verify GEMINI_API_KEY is configured.';
      setError(msg);
      toast.error(msg);
    } finally {
      setScanning(false);
    }
  };

  const handleApply = () => {
    if (!extracted) return;
    onApply({
      supplierName: extracted.supplierName || '',
      invoiceNumber: extracted.invoiceNumber || '',
      date: extracted.date || new Date().toISOString().slice(0, 10),
      discount: typeof extracted.discount === 'number' ? Math.max(0, extracted.discount) : undefined,
      tax: typeof extracted.tax === 'number' ? Math.max(0, extracted.tax) : undefined,
      shipping: typeof extracted.shipping === 'number' ? Math.max(0, extracted.shipping) : undefined,
      notes: 'Imported from AI Receipt Scanner',
      items: rows.filter((r) => r.name.trim() && r.qty > 0),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-card border border-border shadow-2xl p-4 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
              <Sparkles className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">AI Receipt &amp; Supplier Invoice Scanner</h3>
              <p className="text-xs text-muted-foreground">
                Snap or upload a supplier invoice paper to extract items, quantities, and costs into your Purchase Order.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <input
          ref={uploadInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            void handleFileSelected(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            void handleFileSelected(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={scanning}
            onClick={() => cameraInputRef.current?.click()}
            className="py-3 px-4 rounded-xl border-2 border-dashed border-primary/40 bg-primary/5 hover:bg-primary/10 text-primary text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Camera className="w-4 h-4" /> Take Photo (Camera)
          </button>
          <button
            type="button"
            disabled={scanning}
            onClick={() => uploadInputRef.current?.click()}
            className="py-3 px-4 rounded-xl border border-border bg-muted/40 hover:bg-muted text-foreground text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4" /> Upload Invoice Image
          </button>
        </div>

        {scanning && (
          <div className="py-8 flex flex-col items-center justify-center gap-2 text-center rounded-xl border border-border bg-muted/20">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
            <div className="text-xs font-bold text-foreground">Reading invoice with Gemini AI...</div>
            <div className="text-[11px] text-muted-foreground">Extracting supplier details, line items, and unit prices</div>
          </div>
        )}

        {error && !scanning && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900 p-3 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        {!scanning && extracted && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-muted/30 border border-border rounded-xl p-3">
              <div>
                <div className="text-[10px] uppercase text-muted-foreground font-semibold">Supplier</div>
                <div className="font-bold text-foreground truncate">{extracted.supplierName || '—'}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-muted-foreground font-semibold">Invoice #</div>
                <div className="font-bold text-foreground truncate">{extracted.invoiceNumber || '—'}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-muted-foreground font-semibold">Date</div>
                <div className="font-bold text-foreground">{extracted.date || '—'}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-muted-foreground font-semibold">Total</div>
                <div className="font-bold text-emerald-600">${(extracted.total || 0).toFixed(2)}</div>
              </div>
            </div>

            {previewUrl && (
              <details className="text-xs">
                <summary className="cursor-pointer font-semibold text-muted-foreground hover:text-foreground">
                  Preview captured invoice photo
                </summary>
                <img src={previewUrl} alt="Scanned invoice" className="mt-2 max-h-48 rounded-xl border border-border object-contain" />
              </details>
            )}

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {rows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center p-2 rounded-xl border border-border bg-background text-xs">
                  <div className="col-span-12 sm:col-span-5">
                    <select
                      value={row.productId}
                      onChange={(e) => {
                        const prod = products.find((p) => p.id === e.target.value);
                        setRows((prev) =>
                          prev.map((r, i) =>
                            i === idx
                              ? { ...r, productId: e.target.value, name: prod ? prod.name : r.name, cost: prod && r.cost <= 0 ? prod.purchasePrice : r.cost }
                              : r
                          )
                        );
                      }}
                      className="w-full h-8 rounded-lg border border-border bg-card px-2 text-xs font-medium text-foreground"
                    >
                      <option value="">Custom item: {row.name}</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.sku})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <input
                      type="text"
                      value={row.name}
                      onChange={(e) =>
                        setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, name: e.target.value } : r)))
                      }
                      className="w-full h-8 rounded-lg border border-border bg-card px-2 text-xs"
                      placeholder="Item name"
                    />
                  </div>
                  <div className="col-span-3 sm:col-span-2">
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={row.qty}
                      onChange={(e) =>
                        setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, qty: Number(e.target.value) || 0 } : r)))
                      }
                      className="w-full h-8 rounded-lg border border-border bg-card px-2 text-xs font-semibold"
                      title="Quantity"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={row.cost}
                      onChange={(e) =>
                        setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, cost: Number(e.target.value) || 0 } : r)))
                      }
                      className="w-full h-8 rounded-lg border border-border bg-card px-2 text-xs font-semibold"
                      title="Unit Cost"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-border text-xs font-semibold text-foreground hover:bg-muted cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApply}
                className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" /> Apply to Purchase Order
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
