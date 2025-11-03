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

  return (
    <div
      className={`
        ${styles.card.base} ${styles.card.hover}
        ${size === 'large' ? 'p-6' : 'p-4'}
        ${onClick ? 'cursor-pointer' : ''}
        ${className}
      `}
      onClick={onClick}
    >
      <div className="flex items-start justify-between mb-3">
        {icon && (
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${iconBgClasses[color]}`}>
            <div className={colorClasses[color]}>{icon}</div>
          </div>
        )}
        {trend && (
          <div className={`text-xs font-medium px-2 py-1 rounded ${trend.positive ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
            {trend.positive ? '↑' : '↓'} {trend.value}
          </div>
        )}
      </div>
      <div className="flex flex-col">
        <div className={`${size === 'large' ? 'text-4xl' : 'text-3xl'} font-bold mb-1 ${colorClasses[color]}`}>
          {value}
        </div>
        <span className={`text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
          {label}
        </span>
        {subtitle && (
          <span className={`text-xs mt-1 ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
            {subtitle}
          </span>
        )}
      </div>
      {progress !== undefined && (
        <div className="mt-4">
          <div className={`w-full h-2 rounded-full overflow-hidden ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`}>
            <div
              className={`h-full bg-gradient-to-r ${progressGradient}`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
};


