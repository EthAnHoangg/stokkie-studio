import React, { useState } from 'react';
import type { BatchImage } from '../../types';
import { FeedbackDisplay } from './FeedbackDisplay';
import { MetadataDisplay } from './MetadataDisplay';
import { EditorialInfoDisplay } from './EditorialInfoDisplay';
import { AnalysisResultsSummary } from './AnalysisResultsSummary';
import { AnalyzeLogoIcon } from '../common/icons';

interface AnalysisResultsTabsProps {
  image: BatchImage;
  isDark: boolean;
  onEnhance: () => void;
  onExportMetadata: () => void;
}

type TabId = 'overview' | 'analysis' | 'metadata' | 'editorial';

interface Tab {
  id: TabId;
  label: string;
  icon: React.ReactNode;
  badge?: string | number;
}

export const AnalysisResultsTabs: React.FC<AnalysisResultsTabsProps> = ({
  image,
  isDark,
  onEnhance,
  onExportMetadata
}) => {
  const [activeTab, setActiveTab] = useState<TabId>('overview');

  // Count issues for badges
  const issueCount = React.useMemo(() => {
    let count = 0;
    if (image.editorialInfo?.modelReleaseRequired) count++;
    if (image.editorialInfo?.propertyReleaseRequired) count++;
    if (image.editorialInfo?.contentSafety.riskLevel !== 'low') count++;
    return count;
  }, [image.editorialInfo]);

  const tabs: Tab[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      ),
    },
    {
      id: 'analysis',
      label: 'Analysis',
      icon: <AnalyzeLogoIcon className="w-5 h-5" />,
    },
    {
      id: 'metadata',
      label: 'Metadata',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
        </svg>
      ),
    },
    {
      id: 'editorial',
      label: 'Editorial',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
        </svg>
      ),
      badge: issueCount > 0 ? issueCount : undefined,
    },
  ];

  return (
    <div className={`backdrop-blur-lg border rounded-2xl shadow-xl overflow-hidden ${isDark ? 'bg-slate-900/40 border-slate-700/50' : 'bg-white border-slate-200'}`}>
      {/* Tab Headers - Compact Design */}
      <div className={`border-b ${isDark ? 'border-slate-700/50' : 'border-slate-200'}`}>
        <div className="grid grid-cols-4 gap-0">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center gap-1.5 px-3 py-3 transition-all relative ${
                activeTab === tab.id
                  ? isDark
                    ? 'text-indigo-400 bg-indigo-500/10'
                    : 'text-indigo-600 bg-indigo-50'
                  : isDark
                    ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <div className="relative">
                {tab.icon}
                {tab.badge !== undefined && (
                  <span className={`absolute -top-1 -right-1 w-4 h-4 text-[10px] font-bold rounded-full flex items-center justify-center ${
                    isDark
                      ? 'bg-red-500 text-white'
                      : 'bg-red-500 text-white'
                  }`}>
                    {tab.badge}
                  </span>
                )}
              </div>
              <span className="text-xs font-semibold">{tab.label}</span>
              {activeTab === tab.id && (
                <div className={`absolute bottom-0 left-0 right-0 h-0.5 ${isDark ? 'bg-indigo-400' : 'bg-indigo-600'}`} />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div className="p-8">
        {activeTab === 'overview' && (
          <AnalysisResultsSummary
            image={image}
            isDark={isDark}
            onEnhance={onEnhance}
            onExportMetadata={onExportMetadata}
          />
        )}

        {activeTab === 'analysis' && (
          <div className="space-y-6">
            {image.feedback ? (
              <FeedbackDisplay feedback={image.feedback} isDark={isDark} />
            ) : (
              <div className={`text-center py-12 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                <AnalyzeLogoIcon className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>No analysis feedback available yet.</p>
                <p className="text-sm mt-2">Click "Analyze Image" to get detailed feedback.</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'metadata' && (
          <div className="space-y-6">
            {image.metadata ? (
              <MetadataDisplay metadata={image.metadata} isDark={isDark} />
            ) : (
              <div className={`text-center py-12 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                <svg className="w-12 h-12 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                </svg>
                <p>No metadata generated yet.</p>
                <p className="text-sm mt-2">Click "Analyze Image" to generate SEO-optimized metadata.</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'editorial' && (
          <div className="space-y-6">
            {image.editorialInfo ? (
              <EditorialInfoDisplay info={image.editorialInfo} isDark={isDark} />
            ) : (
              <div className={`text-center py-12 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                <svg className="w-12 h-12 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                <p>No editorial information available yet.</p>
                <p className="text-sm mt-2">Click "Analyze Image" to check compliance requirements.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
