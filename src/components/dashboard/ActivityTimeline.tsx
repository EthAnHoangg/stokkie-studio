import React from 'react';
import { useTheme } from '../../contexts/ThemeContext';
import { CheckIcon, SparklesIcon, UploadIcon, WarningIcon } from '../common/icons';

interface ActivityItem {
  id: string;
  type: 'upload' | 'generate' | 'enhance' | 'analyze';
  title: string;
  subtitle?: string;
  timestamp: string;
  thumbnail?: string;
  status: 'complete' | 'processing' | 'error';
  onClick?: () => void;
  projectName?: string;
  workflowType?: 'full' | 'quick' | null;
  commercialScore?: number | null;
  isEnhanced?: boolean;
  canUpgrade?: boolean;
  errorMessage?: string;
}

interface ActivityTimelineProps {
  items: ActivityItem[];
  maxItems?: number;
}

export const ActivityTimeline: React.FC<ActivityTimelineProps> = ({ items, maxItems = 6 }) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const displayItems = items.slice(0, maxItems);

  const getIcon = (type: ActivityItem['type']) => {
    switch (type) {
      case 'upload':
        return <UploadIcon className="w-4 h-4" />;
      case 'generate':
        return <SparklesIcon className="w-4 h-4" />;
      case 'enhance':
        return <SparklesIcon className="w-4 h-4" />;
      case 'analyze':
        return <CheckIcon className="w-4 h-4" />;
    }
  };

  const getTypeLabel = (type: ActivityItem['type']) => {
    switch (type) {
      case 'upload':
        return 'Uploaded';
      case 'generate':
        return 'Generated';
      case 'enhance':
        return 'Enhanced';
      case 'analyze':
        return 'Analyzed';
    }
  };

  const getStatusBadge = (status: ActivityItem['status']) => {
    if (status === 'processing') {
      return (
        <span className={`flex items-center gap-1 text-xs ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`}>
          <div className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse"></div>
          Processing
        </span>
      );
    }
    if (status === 'error') {
      return (
        <span className={`flex items-center gap-1 text-xs ${isDark ? 'text-red-400' : 'text-red-600'}`}>
          <WarningIcon className="w-3 h-3" />
          Error
        </span>
      );
    }
    return null;
  };

  if (displayItems.length === 0) {
    return (
      <div className={`text-center py-12 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
        <SparklesIcon className="w-12 h-12 mx-auto mb-4 opacity-30" />
        <p className="font-medium mb-1">No activity yet</p>
        <p className="text-sm">Start creating to see your activity here</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {displayItems.map((item, index) => (
        <div
          key={item.id}
          className={`flex items-center gap-4 p-3 rounded-lg transition-all ${
            item.onClick ? 'cursor-pointer' : ''
          } ${
            isDark
              ? 'hover:bg-slate-700/30'
              : 'hover:bg-slate-50'
          }`}
          onClick={item.onClick}
        >
          {/* Thumbnail with overlay badges */}
          <div className="relative flex-shrink-0">
            {item.thumbnail ? (
              <img
                src={item.thumbnail}
                alt={item.title}
                className="w-14 h-14 rounded-lg object-cover"
              />
            ) : (
              <div className={`w-14 h-14 rounded-lg flex items-center justify-center ${
                isDark ? 'bg-slate-700/50' : 'bg-slate-100'
              }`}>
                {getIcon(item.type)}
              </div>
            )}

            {/* Commercial Score Badge */}
            {item.commercialScore && (
              <div className={`absolute -top-1 -right-1 w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-bold text-white ${
                item.commercialScore >= 4 ? 'bg-emerald-500' :
                item.commercialScore >= 3 ? 'bg-indigo-500' :
                'bg-amber-500'
              }`}>
                {item.commercialScore}
              </div>
            )}

            {/* Enhancement Badge */}
            {item.isEnhanced && (
              <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-purple-500 flex items-center justify-center">
                <SparklesIcon className="w-3 h-3 text-white" />
              </div>
            )}
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className={`font-medium truncate ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>
                {item.title}
              </p>
              {getStatusBadge(item.status)}

              {/* Workflow Type Badge */}
              {item.workflowType && (
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                  item.workflowType === 'full'
                    ? isDark ? 'bg-indigo-500/20 text-indigo-300' : 'bg-indigo-100 text-indigo-700'
                    : isDark ? 'bg-sky-500/20 text-sky-300' : 'bg-sky-100 text-sky-700'
                }`}>
                  {item.workflowType === 'full' ? 'FULL' : 'QUICK'}
                </span>
              )}

              {/* Can Upgrade Badge */}
              {item.canUpgrade && (
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                  isDark ? 'bg-amber-500/20 text-amber-300' : 'bg-amber-100 text-amber-700'
                }`}>
                  CAN UPGRADE
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs mt-0.5 flex-wrap">
              {/* Project Name */}
              {item.projectName && (
                <>
                  <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>
                    {item.projectName}
                  </span>
                  <span className={isDark ? 'text-slate-600' : 'text-slate-400'}>•</span>
                </>
              )}
              <span className={isDark ? 'text-slate-500' : 'text-slate-500'}>
                {getTypeLabel(item.type)}
              </span>
              <span className={isDark ? 'text-slate-600' : 'text-slate-400'}>•</span>
              <span className={isDark ? 'text-slate-500' : 'text-slate-500'}>
                {item.timestamp}
              </span>
            </div>

            {/* Error Message or Subtitle */}
            {item.status === 'error' && item.errorMessage && (
              <p className={`text-xs mt-1 truncate ${isDark ? 'text-red-400' : 'text-red-600'}`}>
                {item.errorMessage}
              </p>
            )}
            {item.subtitle && item.status !== 'error' && (
              <p className={`text-xs mt-1 truncate ${isDark ? 'text-slate-500' : 'text-slate-600'}`}>
                {item.subtitle}
              </p>
            )}
          </div>

          {/* Action */}
          {item.onClick && item.status === 'complete' && (
            <button
              className={`text-sm font-medium px-3 py-1 rounded transition-colors ${
                isDark
                  ? 'text-indigo-400 hover:text-indigo-300 hover:bg-indigo-500/10'
                  : 'text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50'
              }`}
            >
              View
            </button>
          )}
        </div>
      ))}
    </div>
  );
};
