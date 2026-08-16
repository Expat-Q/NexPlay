import React from 'react';

export interface TabOption {
  id: string;
  label: string;
}

export interface SegmentedTabsProps {
  options: TabOption[];
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
}

export default function SegmentedTabs({
  options,
  activeTab,
  onChange,
  className = '',
}: SegmentedTabsProps) {
  return (
    <div className={`inline-flex p-1 rounded-xl bg-[#0E1424] border border-[#1F2D4A] gap-1 overflow-x-auto scrollbar-none ${className}`}>
      {options.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all whitespace-nowrap touch-target ${
              isActive
                ? 'bg-[#2F69FF] text-white shadow-sm font-semibold'
                : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
