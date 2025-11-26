import React from 'react';
import type { CanvasNode } from '../../canvas/types';
import type { BatchImage } from '../../../types';
import { AnalysisResultsTabs } from '../../analysis/AnalysisResultsTabs';

interface AnalysisModalProps {
  isOpen: boolean;
  node: CanvasNode | null;
  nodes?: CanvasNode[]; // For batch analysis
  isDark: boolean;
  onClose: () => void;
}

export const AnalysisModal: React.FC<AnalysisModalProps> = ({ isOpen, node, nodes, isDark, onClose }) => {
  const isBatchMode = Array.isArray(nodes) && nodes.length > 1;
  const displayNodes = isBatchMode ? nodes : (node ? [node] : []);
  const [selectedNodeIndex, setSelectedNodeIndex] = React.useState(0);
  const currentNode = displayNodes[selectedNodeIndex];

  if (!isOpen || displayNodes.length === 0) return null;

  const analysis = currentNode.analysis || {};
  const status = currentNode.status;

  // Transform canvas node to BatchImage format for AnalysisResultsTabs
  const batchImage: BatchImage = React.useMemo(() => {
    const mimeType = currentNode.mimeType || 'image/png';
    const base64 = currentNode.imageData || '';
    const previewUrl = base64 ? `data:${mimeType};base64,${base64}` : '';

    return {
      id: currentNode.id,
      file: {
        file: new File([], `${currentNode.id}.${mimeType.split('/')[1] || 'png'}`),
        previewUrl,
        base64,
        mimeType,
      },
      status: status || 'idle',
      feedback: analysis.feedback || null,
      metadata: analysis.metadata || null,
      editorialInfo: analysis.editorialInfo || null,
      enhancementPrompt: analysis.enhancementPrompt || '',
      history: [],
      historyIndex: -1,
    } as BatchImage;
  }, [currentNode, analysis, status]);

  // Keyboard navigation for batch mode
  React.useEffect(() => {
    if (!isBatchMode) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSelectedNodeIndex(prev => Math.max(0, prev - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSelectedNodeIndex(prev => Math.min(displayNodes.length - 1, prev + 1));
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isBatchMode, displayNodes.length, onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xl transition-all duration-300">
      <div className={`w-full max-w-3xl rounded-3xl overflow-hidden shadow-2xl shadow-indigo-500/10 transition-all duration-300 ${isDark ? 'bg-slate-900/80 border border-slate-700/50 backdrop-blur-md' : 'bg-white/90 border border-slate-200/60 backdrop-blur-md'}`}>
        <div className={`p-6 flex items-center justify-between ${isDark ? 'border-b border-white/5' : 'border-b border-slate-100'}`}>
          <div className="flex items-center gap-4">
            <h3 className={`font-display text-2xl font-bold bg-gradient-to-r ${isDark ? 'from-white to-slate-400' : 'from-slate-900 to-slate-600'} text-transparent bg-clip-text`}>
              {isBatchMode ? 'Batch Deep Analysis' : 'Deep Analysis'}
            </h3>
            {isBatchMode && (
              <span className={`text-xs font-semibold tracking-wide px-2.5 py-1 rounded-full ${isDark ? 'bg-indigo-500/10 text-indigo-300 border border-indigo-500/20' : 'bg-indigo-50 text-indigo-600 border border-indigo-100'}`}>
                {displayNodes.length} IMAGES
              </span>
            )}
          </div>
          <button onClick={onClose} className={`p-2 rounded-full transition-all duration-200 ${isDark ? 'text-slate-400 hover:text-white hover:bg-white/10' : 'text-slate-400 hover:text-slate-900 hover:bg-slate-100'}`}>
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>

        {/* Batch navigation */}
        {isBatchMode && (
          <>
            <div className={`px-6 py-4 flex items-center justify-between ${isDark ? 'bg-slate-900/50 border-b border-white/5' : 'bg-slate-50/80 border-b border-slate-100'}`}>
              <button
                onClick={() => setSelectedNodeIndex(prev => Math.max(0, prev - 1))}
                disabled={selectedNodeIndex === 0}
                className={`px-4 py-2 rounded-xl flex items-center gap-2 text-sm font-medium transition-all duration-200 ${selectedNodeIndex === 0
                    ? (isDark ? 'text-slate-600 cursor-not-allowed' : 'text-slate-300 cursor-not-allowed')
                    : (isDark ? 'bg-white/5 text-slate-200 hover:bg-white/10 hover:scale-105' : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200 shadow-sm')
                  }`}
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="15 18 9 12 15 6" />
                </svg>
                Previous
              </button>

              <div className="flex items-center gap-3">
                <div className={`text-sm font-medium ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  Image {selectedNodeIndex + 1} of {displayNodes.length}
                </div>

                {/* Progress indicator */}
                <div className="flex items-center gap-1">
                  {displayNodes.map((n, idx) => {
                    const isProcessing = n.status === 'processing';
                    const isError = n.status === 'error';
                    const isComplete = n.status === 'complete' || (n.analysis?.feedback || n.analysis?.metadata);

                    return (
                      <button
                        key={n.id}
                        onClick={() => setSelectedNodeIndex(idx)}
                        className={`w-2 h-2 rounded-full transition-all ${idx === selectedNodeIndex ? 'w-6 h-2' : ''
                          } ${isError
                            ? 'bg-red-500'
                            : isProcessing
                              ? 'bg-blue-500 animate-pulse'
                              : isComplete
                                ? 'bg-green-500'
                                : (isDark ? 'bg-slate-600' : 'bg-slate-300')
                          }`}
                        title={isError ? 'Error' : isProcessing ? 'Processing...' : isComplete ? 'Complete' : 'Pending'}
                      />
                    );
                  })}
                </div>
              </div>

              <button
                onClick={() => setSelectedNodeIndex(prev => Math.min(displayNodes.length - 1, prev + 1))}
                disabled={selectedNodeIndex === displayNodes.length - 1}
                className={`px-4 py-2 rounded-xl flex items-center gap-2 text-sm font-medium transition-all duration-200 ${selectedNodeIndex === displayNodes.length - 1
                    ? (isDark ? 'text-slate-600 cursor-not-allowed' : 'text-slate-300 cursor-not-allowed')
                    : (isDark ? 'bg-white/5 text-slate-200 hover:bg-white/10 hover:scale-105' : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200 shadow-sm')
                  }`}
              >
                Next
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
            </div>
            <div className={`px-6 py-2 text-[10px] font-medium tracking-wide text-center uppercase ${isDark ? 'bg-slate-900/30 text-slate-500 border-b border-white/5' : 'bg-slate-50/50 text-slate-400 border-b border-slate-100'}`}>
              Use ← → arrow keys to navigate
            </div>
          </>
        )}

        {/* Batch summary */}
        {isBatchMode && (
          <div className={`px-6 py-5 border-b ${isDark ? 'bg-slate-900/30 border-white/5' : 'bg-slate-50/30 border-slate-100'}`}>
            <div className="grid grid-cols-3 gap-6">
              <div className="text-center group">
                <div className={`text-3xl font-display font-bold mb-1 transition-transform group-hover:scale-110 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                  {displayNodes.filter(n => n.status === 'complete' || (n.analysis?.feedback || n.analysis?.metadata)).length}
                </div>
                <div className={`text-[10px] font-bold uppercase tracking-wider ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>Completed</div>
              </div>
              <div className="text-center group">
                <div className={`text-3xl font-display font-bold mb-1 transition-transform group-hover:scale-110 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`}>
                  {displayNodes.filter(n => n.status === 'processing').length}
                </div>
                <div className={`text-[10px] font-bold uppercase tracking-wider ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>Processing</div>
              </div>
              <div className="text-center group">
                <div className={`text-3xl font-display font-bold mb-1 transition-transform group-hover:scale-110 ${isDark ? 'text-rose-400' : 'text-rose-600'}`}>
                  {displayNodes.filter(n => n.status === 'error').length}
                </div>
                <div className={`text-[10px] font-bold uppercase tracking-wider ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>Errors</div>
              </div>
            </div>
          </div>
        )}

        {/* Status messages */}
        {(status === 'processing' || analysis.error) && (
          <div className="px-6 pt-6">
            {status === 'processing' && (
              <div className={`${isDark ? 'bg-blue-500/10 border border-blue-500/30 text-blue-200' : 'bg-blue-50 border border-blue-200 text-blue-800'} p-3 rounded-lg text-sm`}>
                Processing analysis...
              </div>
            )}
            {analysis.error && (
              <div className={`${isDark ? 'bg-red-500/10 border border-red-500/30 text-red-200' : 'bg-red-50 border border-red-200 text-red-800'} p-3 rounded-lg text-sm mt-3`}>
                {analysis.error}
              </div>
            )}
          </div>
        )}

        {/* Analysis Results Tabs */}
        <div className="p-6 max-h-[68vh] overflow-y-auto">
          <AnalysisResultsTabs
            image={batchImage}
            isDark={isDark}
            onExportMetadata={() => {
              if (!analysis.metadata) return;
              const data = `Title: ${analysis.metadata.title}\n\nDescription: ${analysis.metadata.description}\n\nKeywords: ${analysis.metadata.keywords.join(', ')}`;
              const blob = new Blob([data], { type: 'text/plain' });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = `analysis_${currentNode.id}_metadata.txt`;
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              URL.revokeObjectURL(url);
            }}
          />
        </div>
      </div>
    </div>
  );
};

export default AnalysisModal;


