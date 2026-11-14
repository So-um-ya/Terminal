import React from 'react';
import { LayoutGrid, List } from 'lucide-react';

export interface FilterOption {
  id: string;
  label: string;
  count?: number;
  color?: string;
}

interface FilterBarProps {
  categories: FilterOption[];
  selectedCategory: string;
  onSelectCategory: (id: string) => void;
  statuses: FilterOption[];
  selectedStatus: string;
  onSelectStatus: (id: string) => void;
  viewMode: 'grid' | 'list';
  onToggleViewMode: (mode: 'grid' | 'list') => void;
  sortBy?: string;
  onSortChange?: (sort: string) => void;
  sortOptions?: { id: string; label: string }[];
}

export const FilterBar: React.FC<FilterBarProps> = ({
  categories,
  selectedCategory,
  onSelectCategory,
  statuses,
  selectedStatus,
  onSelectStatus,
  viewMode,
  onToggleViewMode,
  sortBy,
  onSortChange,
  sortOptions,
}) => {
  return (
    <div className="flex flex-col gap-3 p-3.5 bg-[#0f1319] border-2 border-[#1a222e] shadow-[2px_2px_0px_#000]">
      {/* Top Filter Row: Statuses + Sort + View Mode */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Status Filters */}
        <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Status filter">
          <span className="text-[10px] font-mono text-[#5e6b7c] uppercase tracking-widest mr-1 hidden sm:inline">
            STATUS:
          </span>
          {statuses.map((s) => {
            const isActive = selectedStatus === s.id;
            return (
              <button
                key={s.id}
                onClick={() => onSelectStatus(s.id)}
                className={`px-2.5 py-1 text-[10px] font-mono font-bold tracking-widest uppercase border transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#00ffcc] text-black border-black shadow-[2px_2px_0px_#000]'
                    : 'bg-[#0a0c10] text-[#8b99aa] border-[#2d3848] hover:border-[#48566a] hover:text-white'
                }`}
                style={{ borderRadius: 0 }}
              >
                <span>{s.label}</span>
                {s.count !== undefined && (
                  <span
                    className={`ml-1.5 text-[8.5px] px-1 py-0.2 border ${
                      isActive ? 'bg-black text-[#00ffcc] border-black' : 'bg-[#161c24] text-[#5e6b7c] border-[#2d3848]'
                    }`}
                  >
                    {s.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Right side: Sort + View Toggle */}
        <div className="flex items-center gap-2">
          {sortOptions && onSortChange && (
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-mono text-[#5e6b7c] uppercase tracking-widest hidden md:inline">
                SORT:
              </span>
              <select
                value={sortBy}
                onChange={(e) => onSortChange(e.target.value)}
                className="bg-[#0a0c10] border border-[#2d3848] text-[#8b99aa] hover:text-white text-[10px] font-mono px-2 py-1 outline-none focus:border-[#00ffcc] cursor-pointer"
                style={{ borderRadius: 0 }}
                aria-label="Sort options"
              >
                {sortOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* View Mode Toggle */}
          <div className="flex items-center border border-[#2d3848] bg-[#0a0c10]" role="group" aria-label="View layout toggle">
            <button
              onClick={() => onToggleViewMode('grid')}
              className={`p-1.5 transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[#161c24] text-[#00ffcc]'
                  : 'text-[#5e6b7c] hover:text-[#e6edf3]'
              }`}
              title="Grid View"
              aria-label="Grid layout"
            >
              <LayoutGrid size={14} />
            </button>
            <button
              onClick={() => onToggleViewMode('list')}
              className={`p-1.5 transition-colors cursor-pointer border-l border-[#2d3848] ${
                viewMode === 'list'
                  ? 'bg-[#161c24] text-[#00ffcc]'
                  : 'text-[#5e6b7c] hover:text-[#e6edf3]'
              }`}
              title="List View"
              aria-label="List layout"
            >
              <List size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Category / Template Filter Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none" role="group" aria-label="Category filter">
        <span className="text-[10px] font-mono text-[#5e6b7c] uppercase tracking-widest mr-1 shrink-0 hidden sm:inline">
          GAME ENGINE:
        </span>
        {categories.map((c) => {
          const isActive = selectedCategory === c.id;
          return (
            <button
              key={c.id}
              onClick={() => onSelectCategory(c.id)}
              className={`px-2 py-0.5 text-[9.5px] font-mono font-bold tracking-wider uppercase border shrink-0 transition-all cursor-pointer flex items-center gap-1.5 ${
                isActive
                  ? 'bg-[#161c24] text-white border-[#00ffcc] shadow-[1px_1px_0px_#000]'
                  : 'bg-[#0a0c10] text-[#5e6b7c] border-[#1a222e] hover:border-[#2d3848] hover:text-[#8b99aa]'
              }`}
              style={{
                borderRadius: 0,
                borderColor: isActive ? (c.color || '#00ffcc') : undefined,
                color: isActive ? '#ffffff' : undefined,
              }}
            >
              {isActive && (
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: c.color || '#00ffcc' }}
                />
              )}
              <span>{c.label}</span>
              {c.count !== undefined && (
                <span className="text-[8px] text-[#5e6b7c]">({c.count})</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
