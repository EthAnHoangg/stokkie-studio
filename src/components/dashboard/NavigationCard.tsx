import React from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import { getGradientClass, type GradientVariant } from '../../constants/design-system';

interface NavigationCardProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  gradient: GradientVariant;
  stats?: string;
  badge?: number;
  onClick: () => void;
}

export const NavigationCard: React.FC<NavigationCardProps> = ({
  title,
  description,
  icon,
  gradient,
  stats,
  badge,
  onClick
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  // Use centralized gradient utility for the subtle background tint
  const gradientClass = getGradientClass(theme, gradient);

  return (
    <button
      onClick={onClick}
      className={`group relative w-full text-left p-6 rounded-2xl transition-all duration-300 overflow-hidden border ${isDark
          ? 'bg-slate-900/40 border-white/5 hover:border-white/10 hover:bg-slate-800/60'
          : 'bg-white border-slate-200 hover:border-indigo-300 hover:bg-white'
        } hover:shadow-xl hover:shadow-indigo-500/20 hover:-translate-y-1`}
    >
      {/* Dynamic Background Glow - Increased opacity for better visibility */}
      <div className={`absolute inset-0 opacity-10 group-hover:opacity-20 transition-opacity duration-500 bg-gradient-to-br ${gradientClass}`} />

      {/* Glass Reflection Effect */}
      <div className="absolute inset-0 bg-gradient-to-br from-white/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

      <div className="relative z-10 flex flex-col h-full">
        <div className="flex justify-between items-start mb-5">
          {/* Icon Container with Glassmorphism */}
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3 ${isDark
              ? 'bg-white/5 border border-white/10 shadow-inner'
              : 'bg-indigo-50 border border-indigo-100 shadow-sm'
            }`}>
            <div className={`transition-colors duration-300 ${isDark ? 'text-white/90 group-hover:text-white' : 'text-indigo-600 group-hover:text-indigo-700'
              }`}>
              {icon}
            </div>
          </div>

          {/* Badge */}
          {badge !== undefined && badge > 0 && (
            <div className={`px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide uppercase border ${isDark
                ? 'bg-indigo-500/20 border-indigo-500/30 text-indigo-300'
                : 'bg-indigo-100 border-indigo-200 text-indigo-700'
              }`}>
              {badge} New
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1">
          <h3 className={`text-lg font-bold mb-2 transition-colors ${isDark ? 'text-white group-hover:text-indigo-300' : 'text-slate-900 group-hover:text-indigo-700'
            }`}>
            {title}
          </h3>
          <p className={`text-sm leading-relaxed line-clamp-2 ${isDark ? 'text-slate-400 group-hover:text-slate-300' : 'text-slate-600 group-hover:text-slate-700'
            }`}>
            {description}
          </p>
        </div>

        {/* Stats / Footer */}
        {stats && (
          <div className={`mt-5 pt-4 border-t flex items-center gap-2 text-xs font-medium transition-colors ${isDark
              ? 'border-white/5 text-slate-500 group-hover:text-slate-400'
              : 'border-slate-100 text-slate-500 group-hover:text-indigo-600'
            }`}>
            <div className={`w-1.5 h-1.5 rounded-full ${isDark ? 'bg-indigo-400/50' : 'bg-indigo-500'
              }`} />
            {stats}
          </div>
        )}
      </div>

      {/* Hover Arrow */}
      <div className={`absolute bottom-6 right-6 transition-all duration-300 transform translate-x-4 opacity-0 group-hover:translate-x-0 group-hover:opacity-100 ${isDark ? 'text-indigo-400' : 'text-indigo-600'
        }`}>
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
        </svg>
      </div>
    </button>
  );
};
