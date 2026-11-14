import React, { useRef, useEffect } from 'react';
import { Search, X } from 'lucide-react';

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
}

export const SearchInput: React.FC<SearchInputProps> = ({
  value,
  onChange,
  placeholder = 'SEARCH ARCHIVE [ PRESS / TO FOCUS ]...',
  className = '',
  autoFocus = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Shortcut '/' to focus search input if not already typing in an input
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div
      className={`relative flex items-center bg-[#0a0c10] border-2 border-[#2d3848] focus-within:border-[#00ffcc] focus-within:shadow-[0_0_12px_rgba(0,255,204,0.25)] transition-all ${className}`}
      style={{ borderRadius: 0 }}
    >
      <div className="pl-3 pr-2 text-[#5e6b7c] flex items-center justify-center shrink-0">
        <Search size={14} className="transition-colors group-focus-within:text-[#00ffcc]" />
      </div>

      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="w-full py-2 pr-8 bg-transparent text-xs text-[#e6edf3] placeholder:text-[#5e6b7c] font-mono outline-none tracking-wide"
        style={{ borderRadius: 0 }}
        aria-label="Search games"
      />

      {value && (
        <button
          type="button"
          onClick={() => {
            onChange('');
            inputRef.current?.focus();
          }}
          className="absolute right-2 text-[#5e6b7c] hover:text-[#ff3366] p-1 transition-colors cursor-pointer"
          aria-label="Clear search"
        >
          <X size={13} />
        </button>
      )}
    </div>
  );
};

