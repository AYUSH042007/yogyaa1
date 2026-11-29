import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Search, Check, X } from 'lucide-react';
import type { SelectOption } from '../data/indianEducationOptions';

interface SearchableSelectProps {
  id?: string;
  label: string;
  value: string;
  options: SelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  onChange: (value: string) => void;
  otherValue?: string;
  onOtherChange?: (val: string) => void;
  otherInputLabel?: string;
  otherInputPlaceholder?: string;
  otherTriggerValues?: string[];
  required?: boolean;
  disabled?: boolean;
  error?: string;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  id,
  label,
  value,
  options,
  placeholder = 'Select an option',
  searchPlaceholder = 'Search options...',
  onChange,
  otherValue = '',
  onOtherChange,
  otherInputLabel = 'Please specify',
  otherInputPlaceholder = 'Enter details',
  otherTriggerValues = ['Other', 'others', 'other'],
  required,
  disabled,
  error
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => searchInputRef.current?.focus(), 20);
    } else {
      setQuery('');
    }
  }, [open]);

  const selectedOption = useMemo(
    () => options.find((o) => o.value === value),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        (o.group && o.group.toLowerCase().includes(q)) ||
        (o.keywords && o.keywords.toLowerCase().includes(q))
    );
  }, [options, query]);

  const isOtherSelected = otherTriggerValues.includes(value);

  return (
    <div className="space-y-1.5 min-w-0" ref={containerRef}>
      <label
        htmlFor={id}
        className="block text-xs sm:text-sm font-semibold text-text-muted"
      >
        {label}
        {required && <span className="text-danger-text ml-1">*</span>}
      </label>

      <div className="relative">
        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-expanded={open}
          aria-haspopup="listbox"
          onClick={() => !disabled && setOpen((prev) => !prev)}
          className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-[10px] border bg-surface text-left text-sm flex items-center justify-between gap-2 transition-colors focus:outline-hidden focus:ring-2 focus:ring-focus-ring ${
            error ? 'border-danger-border' : 'border-border-strong hover:border-primary/60'
          } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
        >
          <span className={`truncate ${selectedOption || value ? 'text-text font-medium' : 'text-placeholder'}`}>
            {selectedOption ? selectedOption.label : value || placeholder}
          </span>
          <ChevronDown
            className={`w-4 h-4 text-text-muted shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>

        {open && (
          <div className="absolute left-0 right-0 mt-1.5 z-50 rounded-2xl bg-surface-elevated border border-border overflow-hidden shadow-xl">
            <div className="p-2 border-b border-border bg-surface flex items-center gap-2">
              <Search className="w-4 h-4 text-text-muted shrink-0 ml-1" aria-hidden="true" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full min-w-0 py-1.5 px-1 bg-transparent text-sm text-text placeholder:text-placeholder focus:outline-hidden"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="p-1 text-text-muted hover:text-text cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <ul
              role="listbox"
              className="max-h-60 overflow-y-auto py-1 divide-y divide-border/40"
            >
              {filteredOptions.length === 0 ? (
                <li className="px-3.5 py-3 text-xs text-text-muted text-center">
                  No matching options. Choose &ldquo;Other&rdquo; if not listed.
                </li>
              ) : (
                filteredOptions.map((opt) => {
                  const active = opt.value === value;
                  return (
                    <li key={opt.value}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          onChange(opt.value);
                          setOpen(false);
                        }}
                        className={`w-full min-h-[42px] px-3.5 py-2 text-left text-xs sm:text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          active
                            ? 'bg-primary-soft text-primary-text font-bold'
                            : 'text-text hover:bg-surface'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate">{opt.label}</div>
                          {opt.group && (
                            <div className="text-[10px] text-text-muted truncate">{opt.group}</div>
                          )}
                        </div>
                        {active && <Check className="w-4 h-4 text-primary-text shrink-0" />}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        )}
      </div>

      {isOtherSelected && onOtherChange && (
        <div className="pt-1.5 space-y-1">
          <label className="block text-xs font-semibold text-primary-text">
            {otherInputLabel}
          </label>
          <input
            type="text"
            value={otherValue}
            onChange={(e) => onOtherChange(e.target.value)}
            placeholder={otherInputPlaceholder}
            maxLength={120}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] border border-primary/50 bg-surface text-text placeholder:text-placeholder text-sm focus:ring-2 focus:ring-focus-ring focus:outline-hidden"
          />
        </div>
      )}

      {error && <p className="text-xs font-semibold text-danger-text">{error}</p>}
    </div>
  );
};
