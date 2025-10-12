import React from 'react';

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

export const StatCard: React.FC<StatCardProps> = ({ label, value, icon, className = '', trend }) => (
  <div className={`
    bg-slate-800/50 backdrop-blur-sm border border-slate-700/50 rounded-xl p-4 
    hover:border-slate-600/50 hover:shadow-lg transition-all duration-200
    ${className}
  `}>
    <div className="flex items-center justify-between mb-2">
      <span className="text-slate-400 text-xs font-medium uppercase tracking-wider">{label}</span>
      {icon && <div className="text-slate-400">{icon}</div>}
    </div>
    <div className="flex items-end justify-between">
      <div className="text-2xl font-bold text-slate-100">{value}</div>
      {trend && (
        <div className={`text-xs font-medium ${trend.positive ? 'text-green-400' : 'text-red-400'}`}>
          {trend.positive ? '↑' : '↓'} {trend.value}
        </div>
      )}
    </div>
  </div>
);


