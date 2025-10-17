import React from 'react';

interface TooltipProps {
  label: string;
  position?: 'top' | 'bottom' | 'left' | 'right';
  children: React.ReactNode;
}

// Lightweight tooltip with no portals; relies on CSS for hover/focus visibility
export const Tooltip: React.FC<TooltipProps> = ({ label, position = 'top', children }) => {
  const base = 'absolute px-2 py-1 text-xs rounded-md shadow-md whitespace-nowrap z-50';
  const light = 'bg-slate-900 text-white';
  const dark = 'dark:bg-slate-800 dark:text-slate-100';

  const posClass =
    position === 'top'
      ? 'bottom-full left-1/2 -translate-x-1/2 mb-2'
      : position === 'bottom'
      ? 'top-full left-1/2 -translate-x-1/2 mt-2'
      : position === 'left'
      ? 'right-full top-1/2 -translate-y-1/2 mr-2'
      : 'left-full top-1/2 -translate-y-1/2 ml-2';

  return (
    <span className="relative inline-flex items-center group">
      {children}
      <span
        role="tooltip"
        className={`${base} ${light} ${dark} ${posClass} opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity pointer-events-none`}
      >
        {label}
      </span>
    </span>
  );
};

export default Tooltip;


