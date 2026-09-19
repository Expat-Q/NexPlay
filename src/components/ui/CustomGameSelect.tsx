import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';

export interface CustomGameSelectOption {
  value: string;
  label: string;
  sublabel?: string;
  icon?: React.ReactNode;
}

export interface CustomGameSelectProps {
  label?: string;
  subtext?: string;
  value: string;
  options: CustomGameSelectOption[];
  onChange: (value: string) => void;
  className?: string;
  placeholder?: string;
}

export const CustomGameSelect: React.FC<CustomGameSelectProps> = ({
  label,
  subtext,
  value,
  options,
  onChange,
  className = '',
  placeholder = 'Select option...',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const { isLush } = useTheme();

  const selectedOption = options.find((opt) => opt.value === value);

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  return (
    <div className={`w-full space-y-1.5 text-left relative ${className}`} ref={containerRef}>
      {label && (
        <div className="flex items-center justify-between">
          <label className={`text-xs font-medium block ${
            isLush ? 'text-slate-700' : 'text-slate-300'
          }`}>
            {label}
          </label>
          {subtext && (
            <span className={`text-[11px] font-medium ${
              isLush ? 'text-emerald-700' : 'text-sky-400'
            }`}>{subtext}</span>
          )}
        </div>
      )}

      {/* Custom Trigger Button */}
      <button
        type="button"
        onClick={() => {
          playSound('button');
          setIsOpen(!isOpen);
        }}
        className={`w-full px-3.5 py-2.5 rounded-2xl border text-left flex items-center justify-between transition-all duration-150 shadow-sm active:scale-[0.99] ${
          isLush
            ? isOpen
              ? 'bg-white border-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.15)]'
              : 'bg-emerald-50/40 border-emerald-200 hover:border-emerald-400'
            : isOpen
              ? 'bg-[#0E1626] border-sky-500 shadow-[0_0_14px_rgba(56,189,248,0.25)]'
              : 'bg-slate-900 border-slate-800 hover:border-slate-700'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0 pr-2">
          {selectedOption?.icon && <span className="flex-shrink-0">{selectedOption.icon}</span>}
          <div className="min-w-0">
            <span className={`text-xs font-semibold block truncate ${
              isLush ? 'text-slate-900' : 'text-white'
            }`}>
              {selectedOption ? selectedOption.label : placeholder}
            </span>
            {selectedOption?.sublabel && (
              <span className={`text-[11px] block truncate ${
                isLush ? 'text-slate-500' : 'text-slate-400'
              }`}>
                {selectedOption.sublabel}
              </span>
            )}
          </div>
        </div>

        <div className={`flex-shrink-0 ${
          isLush ? 'text-emerald-700' : 'text-slate-400'
        }`}>
          <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
        </div>
      </button>

      {/* Floating Dropdown List */}
      {isOpen && (
        <div className={`absolute left-0 right-0 top-full mt-1.5 rounded-2xl p-1.5 shadow-xl z-50 animate-in fade-in zoom-in-95 duration-150 space-y-1 backdrop-blur-xl border ${
          isLush
            ? 'bg-white/95 border border-emerald-200 shadow-[0_10px_30px_rgba(16,185,129,0.12)]'
            : 'bg-[#080E1C]/95 border border-slate-800 shadow-[0_10px_30px_rgba(0,0,0,0.8)]'
        }`}>
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                type="button"
                key={opt.value}
                onClick={() => {
                  playSound('button');
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between text-left transition-all ${
                  isSelected
                    ? isLush
                      ? 'bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200'
                      : 'bg-blue-600/20 border border-sky-500/40 text-white shadow-sm font-semibold'
                    : isLush
                      ? 'hover:bg-emerald-50/50 text-slate-700 hover:text-slate-900 border border-transparent'
                      : 'hover:bg-slate-900 text-slate-300 hover:text-white border border-transparent'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {opt.icon && <span className="flex-shrink-0">{opt.icon}</span>}
                  <div className="min-w-0">
                    <span className={`text-xs block truncate ${
                      isSelected
                        ? isLush ? 'text-emerald-900 font-semibold' : 'text-white font-semibold'
                        : isLush ? 'text-slate-800 font-medium' : 'text-slate-200 font-medium'
                    }`}>
                      {opt.label}
                    </span>
                    {opt.sublabel && (
                      <span className={`text-[11px] block truncate ${
                        isLush ? 'text-slate-500' : 'text-slate-400'
                      }`}>
                        {opt.sublabel}
                      </span>
                    )}
                  </div>
                </div>

                {isSelected && (
                  <Check className={`w-4 h-4 flex-shrink-0 ml-2 ${
                    isLush ? 'text-emerald-600' : 'text-sky-400'
                  }`} />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default CustomGameSelect;
