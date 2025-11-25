import React from 'react';
import { useTheme } from '../../../contexts/ThemeContext';
import { getComponentStyles, getColorClasses, getIconBgClasses, getProgressGradient, type ColorVariant } from '../../../constants/design-system';

interface StatCardProps {
  label: React.ReactNode;
  value: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
  trend?: {
    value: string;
    positive: boolean;
  };
  size?: 'default' | 'large';
  color?: ColorVariant;
  subtitle?: string;
  progress?: number; // 0-100
  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  icon,
  className = '',
  trend,
  size = 'default',
  color = 'default',
  subtitle,
  progress,
  onClick
}) => {
  const { theme } = useTheme();
  const styles = getComponentStyles(theme);
  const isDark = theme === 'dark';

  // Use centralized color utilities
  const colorClasses = getColorClasses(theme);
  const iconBgClasses = getIconBgClasses(theme);
  const progressGradient = getProgressGradient(theme, color);

  // Premium card background styles
  const cardBg = isDark
    ? 'bg-slate-900/60 border-white/10'
    : 'bg-white/80 border-slate-200';

  return (
    <div
      className={`
        relative overflow-hidden rounded-[24px] border transition-all duration-300
        ${cardBg}
        ${size === 'large' ? 'p-6' : 'p-5'}
        ${onClick ? 'cursor-pointer hover:-translate-y-1 hover:shadow-lg' : ''}
        ${className}
      `}
      onClick={onClick}
    >
      {/* Decorative gradient blob */}
      <div className={`absolute top-0 right-0 w-24 h-24 bg-gradient-to-br ${iconBgClasses[color]} to-transparent rounded-bl-[60px] ${isDark ? 'opacity-25' : 'opacity-60'} pointer-events-none`} />

      <div className="relative z-10">
        <div className="flex items-start justify-between mb-3">
          {icon && (
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${iconBgClasses[color]} ${isDark ? 'bg-opacity-20' : 'bg-opacity-30'}`}>
              <div className={colorClasses[color]}>{icon}</div>
            </div>
          )}
          {trend && (
            <div className={`text-xs font-bold px-2 py-1 rounded-full ${trend.positive ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>
              {trend.positive ? '↑' : '↓'} {trend.value}
            </div>
          )}
        </div>

        <div className="flex flex-col">
          <span className={`text-xs font-bold uppercase tracking-widest mb-1 ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
            {label}
          </span>
          <div className={`${size === 'large' ? 'text-4xl' : 'text-3xl'} font-display font-bold mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {value}
          </div>
          {subtitle && (
            <span className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {subtitle}
            </span>
          )}
        </div>

        {progress !== undefined && (
          <div className="mt-4">
            <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
              <div
                className={`h-full bg-gradient-to-r ${progressGradient}`}
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};


