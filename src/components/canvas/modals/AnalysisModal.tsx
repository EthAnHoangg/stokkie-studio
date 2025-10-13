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
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className={`w-full max-w-3xl rounded-2xl overflow-hidden ${isDark ? 'bg-slate-900 border border-slate-700' : 'bg-white border border-slate-300'}`}>
        <div className={`p-5 flex items-center justify-between ${isDark ? 'border-b border-slate-700' : 'border-b border-slate-200'}`}>
          <h3 className={`${isDark ? 'text-white' : 'text-slate-900'} text-xl font-semibold`}>Deep Analysis</h3>
          <button onClick={onClose} className={`${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'} transition-colors`}>
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>
        <div className="p-6 space-y-8 max-h-[75vh] overflow-y-auto">
          {status === 'processing' && (
            <div className={`${isDark ? 'bg-blue-500/10 border border-blue-500/30 text-blue-200' : 'bg-blue-50 border border-blue-200 text-blue-800'} p-3 rounded-lg text-sm`}>Processing analysis...</div>
          )}
          {analysis.error && (
            <div className={`${isDark ? 'bg-red-500/10 border border-red-500/30 text-red-200' : 'bg-red-50 border border-red-200 text-red-800'} p-3 rounded-lg text-sm`}>{analysis.error}</div>
          )}
          <FeedbackDisplay feedback={analysis.feedback || null} />
          <MetadataDisplay metadata={analysis.metadata || null} />
          <EditorialInfoDisplay info={analysis.editorialInfo || null} />
          {analysis.enhancementPrompt && (
            <div>
              <h3 className={`text-lg font-semibold ${isDark ? 'text-[var(--text-primary)]' : 'text-slate-900'} mb-2`}>Suggested Enhancement Prompt</h3>
              <p className={`${isDark ? 'text-[var(--text-secondary)]' : 'text-slate-700'} p-3 rounded-md ${isDark ? 'bg-black/20 border border-[var(--border-primary)]/80' : 'bg-slate-50 border border-slate-200'}`}>{analysis.enhancementPrompt}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AnalysisModal;


