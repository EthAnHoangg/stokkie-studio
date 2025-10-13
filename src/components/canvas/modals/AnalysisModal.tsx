import React from 'react';
import type { CanvasNode } from '../../canvas/types';
import { FeedbackDisplay } from '../../analysis/FeedbackDisplay';
import { MetadataDisplay } from '../../analysis/MetadataDisplay';
import { EditorialInfoDisplay } from '../../analysis/EditorialInfoDisplay';

interface AnalysisModalProps {
  isOpen: boolean;
  node: CanvasNode | null;
  isDark: boolean;
  onClose: () => void;
}

export const AnalysisModal: React.FC<AnalysisModalProps> = ({ isOpen, node, isDark, onClose }) => {
  if (!isOpen || !node || node.type !== 'analysis') return null;
  const analysis = node.analysis || {};
  const status = node.status;
  const availableTabs = React.useMemo(() => {
    const tabs: Array<{ key: 'feedback' | 'metadata' | 'editorial'; label: string }> = [];
    if (analysis?.feedback) tabs.push({ key: 'feedback', label: 'AI Analysis & Feedback' });
    if (analysis?.metadata) tabs.push({ key: 'metadata', label: 'Generated Metadata' });
    if (analysis?.editorialInfo) tabs.push({ key: 'editorial', label: 'Editorial Information' });
    // Fallback: if no data yet but processing, show metadata tab placeholder to avoid empty UI bounce
    if (tabs.length === 0 && status === 'processing') {
      tabs.push({ key: 'metadata', label: 'Generated Metadata' });
    }
    return tabs;
  }, [analysis, status]);

  const [activeTab, setActiveTab] = React.useState<'feedback' | 'metadata' | 'editorial'>(() => (analysis?.metadata ? 'metadata' : 'feedback'));
  React.useEffect(() => {
    // Ensure activeTab is always one of the available tabs
    if (!availableTabs.some(t => t.key === activeTab)) {
      setActiveTab(availableTabs[0]?.key || 'metadata');
    }
  }, [availableTabs, activeTab]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className={`w-full max-w-3xl rounded-2xl overflow-hidden ${isDark ? 'bg-slate-900 border border-slate-700' : 'bg-white border border-slate-300'}`}>
        <div className={`p-5 flex items-center justify-between ${isDark ? 'border-b border-slate-700' : 'border-b border-slate-200'}`}>
          <h3 className={`${isDark ? 'text-white' : 'text-slate-900'} text-xl font-semibold`}>Deep Analysis</h3>
          <button onClick={onClose} className={`${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'} transition-colors`}>
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>
        <div className={`px-6 pt-4 pb-3 sticky top-0 z-10 ${isDark ? 'bg-slate-900/95 backdrop-blur supports-[backdrop-filter]:backdrop-blur border-b border-slate-800' : 'bg-white/95 backdrop-blur supports-[backdrop-filter]:backdrop-blur border-b border-slate-200'}`}>
          <div role="tablist" aria-label="Analysis Sections" className="flex gap-2">
            {availableTabs.map(t => (
              <button
                key={t.key}
                role="tab"
                aria-selected={activeTab === (t.key as any)}
                onClick={() => setActiveTab(t.key as any)}
                className={`px-3 py-2 text-sm font-medium rounded-md border transition-colors focus:outline-none focus:ring-2 ${
                  activeTab === t.key
                    ? (isDark ? 'bg-slate-800 text-white border-slate-700 ring-indigo-500' : 'bg-slate-100 text-slate-900 border-slate-300 ring-indigo-500')
                    : (isDark ? 'bg-transparent text-slate-300 border-slate-700 hover:bg-slate-800/60' : 'bg-transparent text-slate-600 border-slate-300 hover:bg-slate-100')
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <div className="p-6 space-y-8 max-h-[68vh] overflow-y-auto">
          {status === 'processing' && (
            <div className={`${isDark ? 'bg-blue-500/10 border border-blue-500/30 text-blue-200' : 'bg-blue-50 border border-blue-200 text-blue-800'} p-3 rounded-lg text-sm`}>Processing analysis...</div>
          )}
          {analysis.error && (
            <div className={`${isDark ? 'bg-red-500/10 border border-red-500/30 text-red-200' : 'bg-red-50 border border-red-200 text-red-800'} p-3 rounded-lg text-sm`}>{analysis.error}</div>
          )}
          {activeTab === 'feedback' && analysis.feedback && (
            <FeedbackDisplay feedback={analysis.feedback || null} isDark={isDark} />
          )}
          {activeTab === 'metadata' && analysis.metadata && (
            <MetadataDisplay metadata={analysis.metadata || null} isDark={isDark} />
          )}
          {activeTab === 'editorial' && analysis.editorialInfo && (
            <EditorialInfoDisplay info={analysis.editorialInfo || null} isDark={isDark} />
          )}
          {analysis.enhancementPrompt && (
            <div>
              <h3 className={`text-lg font-semibold ${isDark ? 'text-[var(--text-primary)]' : 'text-slate-900'} mb-2`}>Suggested Enhancement Prompt</h3>
              <p className={`${isDark ? 'text-[var(--text-secondary)] bg-black/20 border border-[var(--border-primary)]/80' : 'text-slate-800 bg-white border border-slate-300'} p-3 rounded-md`}>{analysis.enhancementPrompt}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AnalysisModal;


