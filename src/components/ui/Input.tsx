import React from 'react';
import { Search, ChevronDown } from 'lucide-react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  icon?: React.ReactNode;
  isSearch?: boolean;
  isUsername?: boolean;
}

export default function Input({
  label,
  error,
  icon,
  isSearch = false,
  isUsername = false,
  className = '',
  ...props
}: InputProps) {
  return (
    <div className="w-full space-y-1.5 text-left">
      {label && (
        <label className="block text-[14px] font-medium text-white">
          {label}
        </label>
      )}

      <div className="relative flex items-center">
        {isSearch && (
          <div className="absolute left-3.5 pointer-events-none text-[#6B7280]">
            <Search className="w-4 h-4" />
          </div>
        )}

        {isUsername && (
          <div className="absolute left-4 pointer-events-none text-[#A0AEC0] font-medium text-sm">
            @
          </div>
        )}

        {icon && !isSearch && !isUsername && (
          <div className="absolute left-3.5 pointer-events-none text-[#6B7280]">
            {icon}
          </div>
        )}

        <input
          className={`w-full bg-[#0E1424] border text-white rounded-xl transition-colors duration-150 outline-none placeholder:text-[#6B7280] text-sm touch-target ${
            isSearch ? 'pl-10 pr-4 py-2.5' : isUsername ? 'pl-9 pr-4 py-2.5' : icon ? 'pl-10 pr-4 py-2.5' : 'px-4 py-2.5'
          } ${
            error
              ? 'border-[#EF4444] focus:border-[#EF4444]'
              : 'border-[#1E293B] focus:border-[#2F69FF]'
          } ${className}`}
          {...props}
        />
      </div>

      {error && (
        <p className="text-xs font-medium text-[#EF4444] mt-1">{error}</p>
      )}
    </div>
  );
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: { label: string; value: string }[];
}

export function Select({ label, options, className = '', ...props }: SelectProps) {
  return (
    <div className="w-full space-y-1.5 text-left">
      {label && (
        <label className="block text-[14px] font-medium text-white">{label}</label>
      )}
      <div className="relative flex items-center">
        <select
          className={`w-full bg-[#0E1424] border border-[#1E293B] focus:border-[#2F69FF] text-white rounded-xl px-4 py-2.5 text-sm appearance-none outline-none cursor-pointer pr-10 ${className}`}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} className="bg-[#0E1424] text-white">
              {opt.label}
            </option>
          ))}
        </select>
        <div className="absolute right-3.5 pointer-events-none text-[#6B7280]">
          <ChevronDown className="w-4 h-4" />
        </div>
      </div>
    </div>
  );
}

export interface CheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export function Checkbox({ label, checked, onChange, className = '', ...props }: CheckboxProps) {
  return (
    <label className={`flex items-center gap-2.5 cursor-pointer select-none text-sm text-white ${className}`}>
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="w-4 h-4 rounded border-[#1E293B] bg-[#0E1424] text-[#2F69FF] focus:ring-0 focus:ring-offset-0 transition-colors cursor-pointer accent-[#2F69FF]"
        {...props}
      />
      <span className="text-[13px] text-[#A0AEC0]">{label}</span>
    </label>
  );
}

export interface RadioProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export function Radio({ label, name, checked, onChange, className = '', ...props }: RadioProps) {
  return (
    <label className={`flex items-center gap-2.5 cursor-pointer select-none text-sm text-white ${className}`}>
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        className="w-4 h-4 border-[#1E293B] bg-[#0E1424] text-[#2F69FF] focus:ring-0 focus:ring-offset-0 cursor-pointer accent-[#2F69FF]"
        {...props}
      />
      <span className="text-[13px] text-[#A0AEC0]">{label}</span>
    </label>
  );
}

export interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
}

export function Toggle({ checked, onChange, label }: ToggleProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      {label && <span className="text-sm font-medium text-white">{label}</span>}
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${
          checked ? 'bg-[#2F69FF]' : 'bg-[#1E293B]'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}
