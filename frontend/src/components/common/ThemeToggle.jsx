import React from 'react';
import { Sun, Moon, Monitor } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export default function ThemeToggle({ size = 'sm', showLabels = false, className = '' }) {
  const { theme, resolvedTheme, setTheme } = useTheme();

  const options = [
    {
      id: 'light',
      label: 'Light',
      icon: Sun,
      tooltip: 'Light theme'
    },
    {
      id: 'dark',
      label: 'Dark',
      icon: Moon,
      tooltip: 'Dark theme'
    },
    {
      id: 'system',
      label: 'System',
      icon: Monitor,
      tooltip: `System default (currently ${resolvedTheme})`
    }
  ];

  const isSmall = size === 'sm';

  return (
    <div 
      className={`inline-flex items-center p-1 rounded-xl bg-slate-200/80 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-800 shadow-inner backdrop-blur-sm transition-colors duration-200 ${className}`}
      role="group"
      aria-label="Theme selector"
    >
      {options.map((opt) => {
        const Icon = opt.icon;
        const isActive = theme === opt.id;

        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setTheme(opt.id)}
            title={opt.tooltip}
            aria-pressed={isActive}
            aria-label={`${opt.label} mode`}
            className={`relative flex items-center justify-center space-x-1.5 rounded-lg font-medium transition-all duration-200 ${
              isSmall ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-sm'
            } ${
              isActive
                ? 'bg-white dark:bg-slate-800 text-sky-600 dark:text-sky-400 shadow-sm border border-slate-200/80 dark:border-slate-700/80 font-semibold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-300/50 dark:hover:bg-slate-800/50'
            }`}
          >
            <Icon 
              className={`${isSmall ? 'h-3.5 w-3.5' : 'h-4 w-4'} transition-transform duration-200 ${
                isActive ? 'scale-110' : 'scale-100 opacity-80'
              }`} 
            />
            {showLabels && (
              <span className="hidden sm:inline font-mono text-[11px] tracking-tight">
                {opt.label}
              </span>
            )}
            {/* Subtle active dot indicator when labels are hidden */}
            {isActive && !showLabels && (
              <span className="sr-only">({opt.label} selected)</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
