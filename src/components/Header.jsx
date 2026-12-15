import React from 'react';
import { Search, Bell, Sun, Moon, Menu } from 'lucide-react';

export default function Header({
  globalSearch,
  setGlobalSearch,
  activeTabTitle,
  currentSpace,
  onOpenNotifications,
  darkMode,
  setDarkMode,
  onOpenMobileMenu
}) {
  return (
    <header className="h-14 border-b border-[#1f2430] bg-[#0c0e17]/90 backdrop-blur-md px-3 md:px-6 flex items-center justify-between gap-2 sticky top-0 z-30">
      {/* Left: Mobile Menu + Active Section & Breadcrumb */}
      <div className="flex items-center space-x-2 md:space-x-3 min-w-0">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open Navigation Menu"
            className="md:hidden p-2 rounded-lg bg-[#141824] border border-[#1f2430] text-gray-300 hover:text-white shrink-0"
          >
            <Menu className="w-4 h-4" />
          </button>
        )}
        <div className="flex items-center space-x-2 text-xs min-w-0">
          <span className="hidden sm:inline text-gray-400 capitalize shrink-0">{currentSpace} Space</span>
          <span className="hidden sm:inline text-gray-400">/</span>
          <h1 className="font-semibold text-white text-xs sm:text-sm tracking-tight truncate">{activeTabTitle}</h1>
        </div>
      </div>

      {/* Center: Global Filter / Quick Search */}
      <div className="hidden sm:block flex-1 max-w-md mx-3 md:mx-6">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
          <input
            type="text"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            placeholder="Search roles, companies, tech stack, questions..."
            className="w-full bg-[#141824] border border-[#1f2430] rounded-lg pl-9 pr-4 py-1.5 text-xs text-white placeholder-gray-400 focus:outline-none focus:border-brand-emerald focus:ring-1 focus:ring-brand-emerald transition-all"
          />
          {globalSearch && (
            <button
              onClick={() => setGlobalSearch('')}
              className="absolute right-2.5 top-2 text-[10px] bg-gray-700/60 hover:bg-gray-600 text-gray-300 px-1.5 py-0.5 rounded"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Right: Quick actions & status */}
      <div className="flex items-center space-x-3">
        {/* Verification Status */}
        <div className="hidden md:flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-brand-emerald/10 border border-brand-emerald/20 text-brand-emerald text-[11px] font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-brand-emerald animate-pulse"></span>
          <span>Personal Command Center Active</span>
        </div>

        {/* Theme Toggle */}
        <button
          onClick={() => setDarkMode(!darkMode)}
          className="p-2 rounded-lg bg-[#141824] border border-[#1f2430] text-gray-400 hover:text-white hover:bg-[#1a2030] transition-colors"
          title="Toggle Theme"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {/* Notifications */}
        <button
          onClick={onOpenNotifications}
          className="p-2 rounded-lg bg-[#141824] border border-[#1f2430] text-gray-400 hover:text-white hover:bg-[#1a2030] transition-colors relative"
          title="Upcoming Deadlines & Actions"
        >
          <Bell className="w-4 h-4" />
          <span className="w-2 h-2 rounded-full bg-brand-amber absolute top-1.5 right-1.5"></span>
        </button>
      </div>
    </header>
  );
}
