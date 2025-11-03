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
  
  // Use centralized gradient utility
  const gradientClass = getGradientClass(theme, gradient);

  return (
    <button
      onClick={onClick}
      className={`relative w-full text-left p-6 rounded-xl transition-all shadow-lg hover:shadow-xl bg-gradient-to-br ${gradientClass} group overflow-hidden`}
    >
      {/* Badge */}
      {badge !== undefined && badge > 0 && (
        <div className="absolute top-3 right-3 w-6 h-6 rounded-full bg-white/30 backdrop-blur-sm flex items-center justify-center">
          <span className="text-xs font-bold text-white">{badge}</span>
        </div>
      )}

      {/* Icon */}
      <div className="w-14 h-14 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
        <div className="text-white">
          {icon}
        </div>
      </div>

      {/* Content */}
      <h3 className="text-xl font-bold text-white mb-2">{title}</h3>
      <p className="text-sm text-white/80 mb-3 line-clamp-2">{description}</p>

      {/* Stats */}
      {stats && (
        <div className="flex items-center gap-2 mt-4">
          <div className="w-2 h-2 rounded-full bg-white/60"></div>
          <span className="text-xs font-medium text-white/90">{stats}</span>
        </div>
      )}

      {/* Decorative gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"></div>
    </button>
  );
};
