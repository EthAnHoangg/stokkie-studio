import React from 'react';
import { useTheme } from '../../contexts/ThemeContext';

const marqueeItems = [
  'AI-Powered Image Analysis',
  'Canvas-Based Visual Workflow',
  'Metadata Generation with Gemini',
  'Browser-Based Processing',
  'Currently in Beta',
  'Built for Stock Photographers',
];

export const PressMarquee: React.FC = () => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <section
      aria-label="Key features"
      className={`py-6 px-4 border-y ${
        isDark ? 'border-slate-800 bg-slate-950/80' : 'border-slate-200 bg-white/80'
      }`}
    >
      <div className="max-w-7xl mx-auto overflow-hidden relative">
        <div
          className={`absolute left-0 top-0 h-full w-16 ${
            isDark ? 'bg-gradient-to-r from-slate-950 to-transparent' : 'bg-gradient-to-r from-white to-transparent'
          }`}
        />
        <div
          className={`absolute right-0 top-0 h-full w-16 ${
            isDark ? 'bg-gradient-to-l from-slate-950 to-transparent' : 'bg-gradient-to-l from-white to-transparent'
          }`}
        />
        <div className="flex gap-12 whitespace-nowrap marquee-track">
          {[...marqueeItems, ...marqueeItems].map((item, idx) => (
            <div
              key={`${item}-${idx}`}
            className={`text-xs sm:text-sm tracking-[0.25em] uppercase ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
              style={{ fontFamily: 'var(--font-body)' }}
            >
              {item}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};


