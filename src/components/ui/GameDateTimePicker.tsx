import React, { useState, useRef, useEffect } from 'react';
import { Calendar, Clock, ChevronLeft, ChevronRight, Check, X } from 'lucide-react';
import { playSound } from '@/utils/sound';

interface GameDateTimePickerProps {
  value: string; // ISO string or datetime-local string (YYYY-MM-DDTHH:mm)
  onChange: (value: string) => void;
  label?: string;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export const GameDateTimePicker: React.FC<GameDateTimePickerProps> = ({
  value,
  onChange,
  label = 'Competition Start Time *',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Parse initial or default date
  const parsedDate = value ? new Date(value) : new Date(Date.now() + 3600 * 1000);
  const validDate = isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

  const [currentYear, setCurrentYear] = useState(validDate.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(validDate.getMonth());
  const [selectedDay, setSelectedDay] = useState(validDate.getDate());
  
  // 12-hour format helper
  let initialHours = validDate.getHours();
  const initialAmPm = initialHours >= 12 ? 'PM' : 'AM';
  initialHours = initialHours % 12 || 12;

  const [selectedHour, setSelectedHour] = useState(initialHours);
  const [selectedMinute, setSelectedMinute] = useState(
    Math.round(validDate.getMinutes() / 5) * 5 % 60
  );
  const [selectedAmPm, setSelectedAmPm] = useState<'AM' | 'PM'>(initialAmPm);

  // Close on outside click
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

  // Format Helper
  const formatDateTimeString = (year: number, month: number, day: number, hour12: number, minute: number, ampm: 'AM' | 'PM') => {
    let hour24 = hour12;
    if (ampm === 'PM' && hour12 < 12) hour24 = hour12 + 12;
    if (ampm === 'AM' && hour12 === 12) hour24 = 0;

    const y = year;
    const m = String(month + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    const h = String(hour24).padStart(2, '0');
    const min = String(minute).padStart(2, '0');

    return `${y}-${m}-${d}T${h}:${min}`;
  };

  const getDaysInMonth = (year: number, month: number) => {
    return new Date(year, month + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (year: number, month: number) => {
    return new Date(year, month, 1).getDay();
  };

  const handlePrevMonth = () => {
    playSound('button');
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(currentYear - 1);
    } else {
      setCurrentMonth(currentMonth - 1);
    }
  };

  const handleNextMonth = () => {
    playSound('button');
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(currentYear + 1);
    } else {
      setCurrentMonth(currentMonth + 1);
    }
  };

  const handleApply = (
    year = currentYear,
    month = currentMonth,
    day = selectedDay,
    hour = selectedHour,
    minute = selectedMinute,
    ampm = selectedAmPm
  ) => {
    const formatted = formatDateTimeString(year, month, day, hour, minute, ampm);
    onChange(formatted);
    playSound('win');
    setIsOpen(false);
  };

  const daysInMonth = getDaysInMonth(currentYear, currentMonth);
  const firstDay = getFirstDayOfMonth(currentYear, currentMonth);

  // Formatted human readable preview string
  const displayFormatted = (() => {
    try {
      const d = value ? new Date(value) : validDate;
      if (isNaN(d.getTime())) return 'Select Date & Time';
      return d.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return 'Select Date & Time';
    }
  })();

  return (
    <div className="w-full space-y-1.5 text-left relative" ref={containerRef}>
      {label && (
        <label className="text-[11px] font-black text-white uppercase tracking-wider block">
          {label}
        </label>
      )}

      {/* Styled Trigger Button */}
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
        <div className="flex items-center gap-2 text-white">
          <Calendar className="w-4 h-4 text-[#38BDF8] flex-shrink-0" />
          <span className="text-xs font-bold font-mono tracking-wide">{displayFormatted}</span>
        </div>
        <Clock className="w-3.5 h-3.5 text-[#64748B]" />
      </button>

      {/* Custom Arcade Calendar Popup */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-2 rounded-2xl bg-[#080E1C]/95 border border-[#1E293B] p-3.5 shadow-[0_12px_40px_rgba(0,0,0,0.9)] z-50 animate-in fade-in zoom-in-95 duration-150 space-y-3 backdrop-blur-2xl">
          
          {/* Header Month / Year Navigation */}
          <div className="flex items-center justify-between border-b border-[#1E293B] pb-2.5">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 rounded-lg bg-[#0E1626] hover:bg-[#1E293B] border border-[#1E293B] text-[#38BDF8] hover:text-white transition-all active:scale-95"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <span className="text-xs font-black text-white tracking-wide uppercase">
              {MONTHS[currentMonth]} {currentYear}
            </span>

            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 rounded-lg bg-[#0E1626] hover:bg-[#1E293B] border border-[#1E293B] text-[#38BDF8] hover:text-white transition-all active:scale-95"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Days Header */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {DAYS.map((d) => (
              <span key={d} className="text-[10px] font-black text-[#64748B] uppercase">
                {d}
              </span>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {/* Empty slots before first day */}
            {Array.from({ length: firstDay }).map((_, i) => (
              <div key={`empty-${i}`} className="p-1.5" />
            ))}

            {/* Actual Month Days */}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const dayNum = i + 1;
              const isSelected = selectedDay === dayNum;
              return (
                <button
                  type="button"
                  key={dayNum}
                  onClick={() => {
                    playSound('button');
                    setSelectedDay(dayNum);
                  }}
                  className={`py-1.5 rounded-lg text-xs font-bold transition-all active:scale-95 ${
                    isSelected
                      ? 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] text-white border border-[#38BDF8] shadow-[0_0_10px_rgba(56,189,248,0.4)]'
                      : 'bg-[#0E1626]/50 hover:bg-[#0E1626] text-[#CBD5E1] hover:text-white border border-transparent'
                  }`}
                >
                  {dayNum}
                </button>
              );
            })}
          </div>

          {/* Time Picker Section */}
          <div className="border-t border-[#1E293B] pt-2.5 space-y-2">
            <div className="flex items-center justify-between text-[10px] font-bold text-[#94A3B8]">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3 text-[#38BDF8]" /> Time Selection
              </span>
              <span className="font-mono text-white font-black">
                {String(selectedHour).padStart(2, '0')}:{String(selectedMinute).padStart(2, '0')} {selectedAmPm}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {/* Hours Selector */}
              <div className="flex-1">
                <select
                  value={selectedHour}
                  onChange={(e) => setSelectedHour(Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg bg-[#0E1626] border border-[#1E293B] text-xs font-mono font-bold text-white outline-none focus:border-[#38BDF8]"
                >
                  {Array.from({ length: 12 }).map((_, i) => (
                    <option key={i + 1} value={i + 1}>
                      {String(i + 1).padStart(2, '0')}
                    </option>
                  ))}
                </select>
              </div>

              <span className="text-white font-bold">:</span>

              {/* Minutes Selector */}
              <div className="flex-1">
                <select
                  value={selectedMinute}
                  onChange={(e) => setSelectedMinute(Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg bg-[#0E1626] border border-[#1E293B] text-xs font-mono font-bold text-white outline-none focus:border-[#38BDF8]"
                >
                  {['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'].map((m) => (
                    <option key={m} value={Number(m)}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              {/* AM / PM Toggle */}
              <div className="flex rounded-lg overflow-hidden border border-[#1E293B]">
                <button
                  type="button"
                  onClick={() => setSelectedAmPm('AM')}
                  className={`px-2 py-1 text-[10px] font-black transition-all ${
                    selectedAmPm === 'AM'
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-[#0E1626] text-[#64748B] hover:text-white'
                  }`}
                >
                  AM
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedAmPm('PM')}
                  className={`px-2 py-1 text-[10px] font-black transition-all ${
                    selectedAmPm === 'PM'
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-[#0E1626] text-[#64748B] hover:text-white'
                  }`}
                >
                  PM
                </button>
              </div>
            </div>
          </div>

          {/* Quick Presets & Confirm Buttons */}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                const in1h = new Date(Date.now() + 3600 * 1000);
                setCurrentYear(in1h.getFullYear());
                setCurrentMonth(in1h.getMonth());
                setSelectedDay(in1h.getDate());
                let h = in1h.getHours();
                const ampm = h >= 12 ? 'PM' : 'AM';
                h = h % 12 || 12;
                setSelectedHour(h);
                setSelectedMinute(0);
                setSelectedAmPm(ampm);
                handleApply(in1h.getFullYear(), in1h.getMonth(), in1h.getDate(), h, 0, ampm);
              }}
              className="px-2.5 py-2 rounded-xl bg-[#0E1626] hover:bg-[#1E293B] border border-[#1E293B] text-[10px] font-bold text-[#94A3B8] hover:text-white transition-all active:scale-95"
            >
              In 1 Hour
            </button>

            <button
              type="button"
              onClick={() => {
                const tom = new Date(Date.now() + 24 * 3600 * 1000);
                setCurrentYear(tom.getFullYear());
                setCurrentMonth(tom.getMonth());
                setSelectedDay(tom.getDate());
                handleApply(tom.getFullYear(), tom.getMonth(), tom.getDate(), selectedHour, selectedMinute, selectedAmPm);
              }}
              className="px-2.5 py-2 rounded-xl bg-[#0E1626] hover:bg-[#1E293B] border border-[#1E293B] text-[10px] font-bold text-[#94A3B8] hover:text-white transition-all active:scale-95"
            >
              Tomorrow
            </button>

            <button
              type="button"
              onClick={() => handleApply()}
              className="flex-1 py-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#00E5FF] text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1 shadow-md active:scale-95 transition-all"
            >
              <Check className="w-3.5 h-3.5" /> Set Date
            </button>
          </div>

        </div>
      )}
    </div>
  );
};

export default GameDateTimePicker;
