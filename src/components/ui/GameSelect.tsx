import React from 'react';
import { ChevronDown } from 'lucide-react';

export interface GameSelectOption {
  value: string;
  label: string;
  sublabel?: string;
  icon?: React.ReactNode;
}

export interface GameSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: GameSelectOption[];
  subtext?: string;
  error?: string;
  className?: string;
}

export const GameSelect: React.FC<GameSelectProps> = ({
  label,
  options,
  subtext,
  error,
  className = '',
  value,
  onChange,
  ...props
}) => {
  return (
    <div className="w-full space-y-1.5 text-left">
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

      <div className="relative flex items-center">
        <select
          value={value}
          onChange={onChange}
          className={`w-full appearance-none px-3.5 py-2.5 rounded-xl bg-[#0E1626] border text-xs font-bold text-white outline-none cursor-pointer pr-10 transition-all duration-150 shadow-sm ${
            error
              ? 'border-[#EF4444] focus:border-[#EF4444]'
              : 'border-[#1E293B] hover:border-white/20 focus:border-[#38BDF8] focus:shadow-[0_0_12px_rgba(56,189,248,0.3)]'
          } ${className}`}
          {...props}
        >
          {options.map((opt) => (
            <option
              key={opt.value}
              value={opt.value}
              className="bg-[#0E1626] text-white py-2 font-sans"
            >
              {opt.label} {opt.sublabel ? `• ${opt.sublabel}` : ''}
            </option>
          ))}
        </select>

        {/* Custom Chevron Indicator */}
        <div className="absolute right-3.5 pointer-events-none text-[#38BDF8] flex items-center">
          <ChevronDown className="w-4 h-4" />
        </div>
      </div>

      {error && (
        <p className="text-[10px] text-[#EF4444] font-medium">{error}</p>
      )}
    </div>
  );
};

export default GameSelect;
