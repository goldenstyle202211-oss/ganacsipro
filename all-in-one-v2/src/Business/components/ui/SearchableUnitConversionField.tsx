import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, PlusCircle, Search, X } from 'lucide-react';

export interface SelectableUnitItem {
  short: string;
  name: string;
  factor: number;
  aliases?: string[];
  category?: string;
}

interface SearchableUnitConversionFieldProps {
  label: string;
  conversionLabel?: string;
  placeholder: string;
  baseUnitShort: string;
  selectedShort: string;
  conversionRate: string;
  options: SelectableUnitItem[];
  onSelectUnit: (short: string, defaultFactor: number) => void;
  onChangeConversionRate: (rate: string) => void;
  onClearUnit?: () => void;
  actionButton?: {
    label: string;
    onClick: () => void;
  };
  minRate?: number;
  rateStep?: string;
  helperText?: string;
}

export function SearchableUnitConversionField({
  label,
  conversionLabel,
  placeholder,
  baseUnitShort,
  selectedShort,
  conversionRate,
  options,
  onSelectUnit,
  onChangeConversionRate,
  onClearUnit,
  actionButton,
  minRate = 0.0001,
  rateStep = 'any',
  helperText,
}: SearchableUnitConversionFieldProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIndex, setHighlightIndex] = useState(0);

  const selectedOption = useMemo(() => {
    if (!selectedShort.trim()) return undefined;
    const key = selectedShort.trim().toLowerCase();
    return options.find((o) => o.short.toLowerCase() === key || o.name.toLowerCase() === key);
  }, [options, selectedShort]);

  const numericRate = useMemo(() => {
    const n = Number(conversionRate);
    return Number.isFinite(n) && n > 0 ? n : selectedOption?.factor || 1;
  }, [conversionRate, selectedOption]);

  const displayName = selectedOption?.name || (selectedShort ? selectedShort.toUpperCase() : '');
  const displayShort = selectedOption?.short || selectedShort;
  const baseUpper = (baseUnitShort || 'pc').toUpperCase();

  // Keep input text synced when dropdown is closed
  const inputDisplayValue = open
    ? query
    : selectedShort
    ? `${displayName} (${displayShort.toUpperCase()}) · ${numericRate}×`
    : '';

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => {
      const nameMatch = o.name.toLowerCase().includes(q);
      const shortMatch = o.short.toLowerCase().includes(q);
      const aliasMatch = Array.isArray(o.aliases) && o.aliases.some((a) => a.toLowerCase().includes(q));
      return nameMatch || shortMatch || aliasMatch;
    });
  }, [options, query]);

  useEffect(() => {
    setHighlightIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const handlePick = (opt: SelectableUnitItem) => {
    const isSameBase = opt.short.toLowerCase() === baseUnitShort.toLowerCase();
    const defaultFactor = isSameBase ? 1 : Math.max(0.0001, Number(opt.factor) || 1);
    onSelectUnit(opt.short, defaultFactor);
    setOpen(false);
    setQuery('');
  };

  return (
    <div
      ref={containerRef}
      className="rounded-xl border border-border bg-muted/20 p-3.5 space-y-3 sm:col-span-2 lg:col-span-1"
    >
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-foreground">{label}</label>
        {actionButton && (
          <button
            type="button"
            onClick={actionButton.onClick}
            className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            {actionButton.label}
          </button>
        )}
      </div>

      {/* Connected Searchable Unit Selector */}
      <div className="relative">
        <div className="relative flex items-center">
          <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={inputDisplayValue}
            placeholder={placeholder}
            onFocus={() => {
              setQuery('');
              setOpen(true);
            }}
            onChange={(e) => {
              setQuery(e.target.value);
              if (!open) setOpen(true);
            }}
            onKeyDown={(e) => {
              if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
                setOpen(true);
                return;
              }
              if (e.key === 'Escape') {
                setOpen(false);
                setQuery('');
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setHighlightIndex((i) => Math.min(filteredOptions.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setHighlightIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && open && filteredOptions[highlightIndex]) {
                e.preventDefault();
                handlePick(filteredOptions[highlightIndex]);
              }
            }}
            className="h-10 w-full rounded-lg border border-input bg-background pl-8 pr-14 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
          />
          <div className="absolute right-2 flex items-center gap-1">
            {selectedShort && onClearUnit && (
              <button
                type="button"
                title="Clear unit"
                onClick={() => {
                  onClearUnit();
                  setQuery('');
                  setOpen(false);
                }}
                className="h-6 w-6 rounded hover:bg-muted inline-flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              tabIndex={-1}
              onClick={() => {
                setQuery('');
                setOpen((v) => !v);
              }}
              className="h-6 w-6 rounded hover:bg-muted inline-flex items-center justify-center text-muted-foreground cursor-pointer"
            >
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>

        {open && (
          <div className="absolute z-40 mt-1.5 w-full max-h-60 overflow-y-auto rounded-xl border border-border bg-card shadow-lg divide-y divide-border/50">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-3 text-xs text-muted-foreground text-center">
                No matching units for &ldquo;{query}&rdquo;
              </div>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected = selectedShort.toLowerCase() === opt.short.toLowerCase();
                const effectiveFactor = isSelected ? numericRate : opt.factor;
                const isHighlighted = idx === highlightIndex;
                return (
                  <button
                    key={opt.short}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handlePick(opt);
                    }}
                    onMouseEnter={() => setHighlightIndex(idx)}
                    className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-sm transition-colors cursor-pointer ${
                      isHighlighted ? 'bg-primary/10 text-foreground' : 'hover:bg-muted/50 text-foreground'
                    }`}
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <span className="font-medium truncate">
                        {opt.name} ({opt.short.toUpperCase()})
                      </span>
                      <span className="text-xs font-semibold text-primary tabular shrink-0">
                        · {effectiveFactor}×
                      </span>
                    </div>
                    {isSelected && <Check className="h-4 w-4 text-primary shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Connected Conversion Rate Input */}
      {selectedShort ? (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[11px] font-semibold text-muted-foreground">
              {conversionLabel || `Conversion Rate (1 ${displayName} = ? ${baseUpper})`}
            </label>
            <span className="text-[11px] font-bold text-primary tabular">
              1 {displayName} = {numericRate} {baseUpper}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground shrink-0">
              1 {displayName} =
            </span>
            <input
              type="number"
              min={minRate}
              step={rateStep}
              value={conversionRate}
              onChange={(e) => onChangeConversionRate(e.target.value)}
              className="h-9 flex-1 min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm font-semibold tabular text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
            />
            <span className="text-xs font-bold uppercase text-foreground shrink-0">{baseUpper}</span>
          </div>
        </div>
      ) : (
        <div className="text-[11px] text-muted-foreground">
          {helperText || `Select a unit above to configure its conversion to ${baseUpper}.`}
        </div>
      )}
    </div>
  );
}
