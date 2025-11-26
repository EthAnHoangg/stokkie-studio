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
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      ),
    },
    {
      id: 'analysis',
      label: 'Analysis',
      icon: <AnalyzeLogoIcon className="w-4 h-4" />,
    },
    {
      id: 'metadata',
      label: 'Metadata',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
        </svg>
      ),
    },
    {
      id: 'editorial',
      label: 'Editorial',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
        </svg>
      ),
      badge: issueCount > 0 ? issueCount : undefined,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Tab Headers - Floating Pills */}
      <div className="flex justify-center">
        <div className={`inline-flex p-1.5 rounded-full border backdrop-blur-xl shadow-lg ${isDark
            ? 'bg-slate-900/80 border-white/10'
            : 'bg-white/80 border-white/40'
          }`}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex items-center gap-2 px-5 py-2.5 rounded-full transition-all duration-300 ${activeTab === tab.id
                  ? isDark
                    ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/25'
                    : 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/25'
                  : isDark
                    ? 'text-slate-400 hover:text-white hover:bg-white/5'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                }`}
            >
              {tab.icon}
              <span className="text-sm font-bold">{tab.label}</span>

              {tab.badge !== undefined && (
                <span className={`absolute -top-1 -right-1 w-4 h-4 text-[10px] font-bold rounded-full flex items-center justify-center shadow-sm ${isDark
                    ? 'bg-red-500 text-white ring-2 ring-slate-900'
                    : 'bg-red-500 text-white ring-2 ring-white'
                  }`}>
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content - Glass Card */}
      <div className={`rounded-3xl border backdrop-blur-xl shadow-xl overflow-hidden transition-all duration-500 ${isDark
          ? 'bg-slate-900/40 border-white/5'
          : 'bg-white/60 border-white/40'
        }`}>
        <div className="p-6 sm:p-8">
          {activeTab === 'overview' && (
            <div className="animate-fade-in">
              <AnalysisResultsSummary
                image={image}
                isDark={isDark}
                onExportMetadata={onExportMetadata}
              />
            </div>
          )}

          {activeTab === 'analysis' && (
            <div className="animate-fade-in space-y-6">
              {image.feedback ? (
                <FeedbackDisplay feedback={image.feedback} isDark={isDark} />
              ) : (
                <div className={`text-center py-16 rounded-2xl border border-dashed ${isDark ? 'border-slate-700/50 bg-slate-800/20' : 'border-slate-200 bg-slate-50/50'
                  }`}>
                  <div className={`w-16 h-16 mx-auto mb-4 rounded-2xl flex items-center justify-center ${isDark ? 'bg-slate-800 text-slate-600' : 'bg-slate-100 text-slate-400'
                    }`}>
                    <AnalyzeLogoIcon className="w-8 h-8" />
                  </div>
                  <h4 className={`text-lg font-bold mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    No Analysis Yet
                  </h4>
                  <p className={`text-sm max-w-xs mx-auto ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
                    Run a full commercial analysis to get detailed feedback on composition and lighting.
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'metadata' && (
            <div className="animate-fade-in space-y-6">
              {image.metadata ? (
                <MetadataDisplay metadata={image.metadata} isDark={isDark} />
              ) : (
                <div className={`text-center py-16 rounded-2xl border border-dashed ${isDark ? 'border-slate-700/50 bg-slate-800/20' : 'border-slate-200 bg-slate-50/50'
                  }`}>
                  <div className={`w-16 h-16 mx-auto mb-4 rounded-2xl flex items-center justify-center ${isDark ? 'bg-slate-800 text-slate-600' : 'bg-slate-100 text-slate-400'
                    }`}>
                    <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                    </svg>
                  </div>
                  <h4 className={`text-lg font-bold mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    No Metadata
                  </h4>
                  <p className={`text-sm max-w-xs mx-auto ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
                    Generate SEO-optimized titles, descriptions, and keywords for your image.
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'editorial' && (
            <div className="animate-fade-in space-y-6">
              {image.editorialInfo ? (
                <EditorialInfoDisplay info={image.editorialInfo} isDark={isDark} />
              ) : (
                <div className={`text-center py-16 rounded-2xl border border-dashed ${isDark ? 'border-slate-700/50 bg-slate-800/20' : 'border-slate-200 bg-slate-50/50'
                  }`}>
                  <div className={`w-16 h-16 mx-auto mb-4 rounded-2xl flex items-center justify-center ${isDark ? 'bg-slate-800 text-slate-600' : 'bg-slate-100 text-slate-400'
                    }`}>
                    <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                  </div>
                  <h4 className={`text-lg font-bold mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    No Editorial Info
                  </h4>
                  <p className={`text-sm max-w-xs mx-auto ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
                    Check for model releases, property releases, and content safety requirements.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
