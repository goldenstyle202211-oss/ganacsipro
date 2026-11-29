import React, { useRef, useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { toast } from 'sonner';
import { BizButton } from '@/src/Business/components/ui/Primitives';
import type { ExcelImportResult } from '@/src/Business/lib/excelImport';

export function ExcelImportButton({
  label = 'Import Excel',
  onImport,
}: {
  label?: string;
  onImport: (file: File) => Promise<ExcelImportResult>;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const res = await onImport(file);
      if (res.imported === 0) {
        toast.error('No valid rows found in the selected Excel file.');
      } else {
        toast.success(
          `Imported & saved ${res.imported} record${res.imported === 1 ? '' : 's'}${
            res.skipped > 0 ? ` (${res.skipped} skipped)` : ''
          }`
        );
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to import Excel file.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={handleFileChange}
      />
      <BizButton
        type="button"
        variant="outline"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
      >
        <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
        {busy ? 'Importing...' : label}
      </BizButton>
    </>
  );
}
