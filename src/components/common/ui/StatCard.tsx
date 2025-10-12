import React from 'react';
import { useTheme } from '../../../contexts/ThemeContext';
import { getComponentStyles } from '../../../constants/design-system';

interface StatCardProps {
  label: React.ReactNode;
  value: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
  trend?: {
    value: string;
    positive: boolean;
  };
}

export const StatCard: React.FC<StatCardProps> = ({ label, value, icon, className = '', trend }) => {
  const { theme } = useTheme();
  const styles = getComponentStyles(theme);
  const isDark = theme === 'dark';
  
  return (
    <div className={`
      ${styles.card.base} p-4 ${styles.card.hover}
      ${className}
    `}>
      <div className="flex items-center justify-between mb-2">
        <span className={`text-xs font-medium uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
          {label}
        </span>
        {icon && <div className={isDark ? 'text-slate-400' : 'text-slate-600'}>{icon}</div>}
      </div>
      <div className="flex items-end justify-between">
        <div className={`text-2xl font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
          {value}
        </div>
        {trend && (
          <div className={`text-xs font-medium ${trend.positive ? 'text-green-400' : 'text-red-400'}`}>
            {trend.positive ? '↑' : '↓'} {trend.value}
          </div>
        )}
      </div>
    </div>
  );
};


