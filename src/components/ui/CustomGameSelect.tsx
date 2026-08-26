import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { playSound } from '@/utils/sound';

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
          <label className="text-[11px] font-black text-[#CBD5E1] uppercase tracking-wider block">
            {label}
          </label>
          {subtext && (
            <span className="text-[9px] text-[#38BDF8] font-bold">{subtext}</span>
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
        className={`w-full px-3.5 py-2.5 rounded-xl bg-[#0E1626] border text-left flex items-center justify-between transition-all duration-150 shadow-md active:scale-[0.99] ${
          isOpen
            ? 'border-[#38BDF8] shadow-[0_0_14px_rgba(56,189,248,0.35)]'
            : 'border-[#1E293B] hover:border-white/20'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 pr-2">
          {selectedOption?.icon && <span className="flex-shrink-0">{selectedOption.icon}</span>}
          <div className="min-w-0">
            <span className="text-xs font-bold text-white block truncate">
              {selectedOption ? selectedOption.label : placeholder}
            </span>
            {selectedOption?.sublabel && (
              <span className="text-[9px] text-[#38BDF8] font-mono block truncate">
                {selectedOption.sublabel}
              </span>
            )}
          </div>
        </div>

        <div className="flex-shrink-0 text-[#38BDF8]">
          <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180 text-white' : ''}`} />
        </div>
      </button>

      {/* Custom Arcade Floating Dropdown List */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1.5 rounded-2xl bg-[#080E1C] border border-[#1E293B] p-1.5 shadow-[0_10px_30px_rgba(0,0,0,0.8)] z-50 animate-in fade-in zoom-in-95 duration-150 space-y-1 backdrop-blur-xl">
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
                className={`w-full px-3 py-2 rounded-xl flex items-center justify-between text-left transition-all ${
                  isSelected
                    ? 'bg-[#2563EB]/30 border border-[#38BDF8]/60 text-white shadow-sm'
                    : 'hover:bg-[#0E1626] text-[#94A3B8] hover:text-white border border-transparent'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {opt.icon && <span className="flex-shrink-0">{opt.icon}</span>}
                  <div className="min-w-0">
                    <span className={`text-xs font-bold block truncate ${isSelected ? 'text-white' : 'text-[#CBD5E1]'}`}>
                      {opt.label}
                    </span>
                    {opt.sublabel && (
                      <span className="text-[9px] text-[#64748B] block truncate">
                        {opt.sublabel}
                      </span>
                    )}
                  </div>
                </div>

                {isSelected && (
                  <Check className="w-3.5 h-3.5 text-[#22C55E] flex-shrink-0 ml-2" />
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
