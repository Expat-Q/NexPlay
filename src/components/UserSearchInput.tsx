import React, { useState, useEffect, useRef } from 'react';
import { searchFarcasterUsers, FarcasterUser } from "@/lib/farcaster";
import { useDebounce } from 'react-use'; // Or use standard useEffect debounce if react-use not available (using standard here to match prev)

interface UserSearchInputProps {
    value: string;
    onChange: (value: string) => void;
    onSelect: (user: FarcasterUser) => void;
    placeholder?: string;
    className?: string;
    autoFocus?: boolean;
}

export default function UserSearchInput({ value, onChange, onSelect, placeholder, className, autoFocus }: UserSearchInputProps) {
    const [suggestions, setSuggestions] = useState<FarcasterUser[]>([]);
    const [loading, setLoading] = useState(false);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const wrapperRef = useRef<HTMLDivElement>(null);

    // Close on click outside
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
                setShowSuggestions(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // Debounce search
    useEffect(() => {
        const timer = setTimeout(async () => {
            if (value.length >= 2) {
                setLoading(true);
                const results = await searchFarcasterUsers(value);
                setSuggestions(results);
                setLoading(false);
                setShowSuggestions(true);
            } else {
                setSuggestions([]);
                setShowSuggestions(false);
            }
        }, 500);
        return () => clearTimeout(timer);
    }, [value]);

    return (
        <div className="relative w-full" ref={wrapperRef}>
            <input
                type="text"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                onFocus={() => { if (suggestions.length > 0) setShowSuggestions(true); }}
                placeholder={placeholder}
                className={className}
                autoFocus={autoFocus}
            />

            {showSuggestions && value.length >= 2 && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-[#1A1C35] rounded-xl border border-gray-200 dark:border-white/10 shadow-xl z-50 overflow-hidden max-h-60 overflow-y-auto custom-scrollbar text-left">
                    {loading ? (
                        <div className="p-4 text-center text-gray-500 text-xs">Loading...</div>
                    ) : suggestions.length > 0 ? (
                        suggestions.map((p) => (
                            <div
                                key={p.fid}
                                onClick={() => {
                                    onSelect(p);
                                    setShowSuggestions(false);
                                }}
                                className="flex items-center gap-3 p-3 hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer border-b border-gray-100 dark:border-white/5 last:border-none transition-colors"
                            >
                                <div className="w-8 h-8 rounded-full overflow-hidden bg-gray-200 dark:bg-gray-700 shrink-0">
                                    <img
                                        src={p.pfp?.url || `https://unavatar.io/${p.username}`}
                                        alt={p.username}
                                        className="w-full h-full object-cover"
                                        onError={(e) => {
                                            const target = e.target as HTMLImageElement;
                                            // Fallback sequence: Original -> Generic Unavatar -> Placeholder
                                            if (!target.src.includes('https://unavatar.io/' + p.username)) {
                                                target.src = `https://unavatar.io/${p.username}`;
                                            } else {
                                                target.src = 'https://unavatar.io/placeholder';
                                            }
                                        }}
                                    />
                                </div>
                                <div className="min-w-0">
                                    <div className="font-bold text-sm text-gray-900 dark:text-white truncate">{p.displayName}</div>
                                    <div className="text-xs text-gray-500 truncate">@{p.username}</div>
                                </div>
                            </div>
                        ))
                    ) : (
                        <div className="p-3 text-center text-gray-400 text-xs">No users found</div>
                    )}
                </div>
            )}
        </div>
    );
}
