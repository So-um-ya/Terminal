import React from 'react';
import {
  Users,
  Layers,
  Mail,
  FileText,
  Activity,
  Sliders,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

export type AdminTab = 'USERS' | 'CONTENT' | 'MESSAGING' | 'REPORTS' | 'AUDIT_LOGS' | 'SYSTEM_CONTROLS';

export interface AdminSidebarProps {
  activeTab: AdminTab;
  onSelectTab: (tab: AdminTab) => void;
  openReportsCount?: number;
  pendingGMsCount?: number;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  activeTab,
  onSelectTab,
  openReportsCount = 0,
  pendingGMsCount = 0,
  collapsed,
  onToggleCollapse,
}) => {
  const navItems = [
    {
      id: 'USERS' as AdminTab,
      label: 'Users',
      icon: Users,
      badge: pendingGMsCount > 0 ? String(pendingGMsCount) : null,
    },
    {
      id: 'CONTENT' as AdminTab,
      label: 'Content',
      icon: Layers,
      badge: null,
    },
    {
      id: 'MESSAGING' as AdminTab,
      label: 'Messaging',
      icon: Mail,
      badge: null,
    },
    {
      id: 'REPORTS' as AdminTab,
      label: 'Reports',
      icon: FileText,
      badge: openReportsCount > 0 ? String(openReportsCount) : null,
    },
    {
      id: 'AUDIT_LOGS' as AdminTab,
      label: 'Audit logs',
      icon: Activity,
      badge: null,
    },
    {
      id: 'SYSTEM_CONTROLS' as AdminTab,
      label: 'System',
      icon: Sliders,
      badge: null,
    },
  ];

  return (
    <aside
      className={`relative z-40 bg-[#0d1016] border-r border-[#1d2430] flex flex-col justify-between shrink-0 transition-[width] duration-150 select-none h-full overflow-y-auto ${
        collapsed ? 'w-16' : 'w-60'
      }`}
      aria-label="Admin Navigation Sidebar"
    >
      <div>
        <div className="px-4 py-3 border-b border-[#1d2430] flex items-center justify-between gap-2">
          {!collapsed && (
            <span className="font-mono font-semibold text-sm text-white truncate">
              Terminal
            </span>
          )}

          <button
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:flex w-7 h-7 rounded-md items-center justify-center bg-[#141922] border border-[#252e3d] text-[#8b99aa] hover:text-white hover:border-[#3b475c] transition-colors cursor-pointer shrink-0"
          >
            {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>
        </div>

        <nav className="p-2 flex flex-col gap-1" aria-label="Admin sections">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-left font-sans text-sm transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#171e29] text-white font-medium border border-[#2a3444]'
                    : 'text-[#8b99aa] border border-transparent hover:bg-[#141922] hover:text-[#e6edf3]'
                }`}
                title={collapsed ? item.label : undefined}
              >
                <Icon
                  size={16}
                  strokeWidth={1.75}
                  className={isActive ? 'text-[#00ffcc] shrink-0' : 'text-[#6c7a8d] shrink-0'}
                />

                {!collapsed && (
                  <div className="flex-1 flex items-center justify-between min-w-0">
                    <span className="truncate">{item.label}</span>
                    {item.badge && (
                      <span className="font-mono text-[11px] tabular-nums text-[#00ffcc] bg-[#141922] border border-[#252e3d] px-1.5 py-0.5 rounded-sm shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </aside>
  );
};
