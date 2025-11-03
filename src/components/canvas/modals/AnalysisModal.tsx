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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className={`w-full max-w-3xl rounded-2xl overflow-hidden ${isDark ? 'bg-slate-900 border border-slate-700' : 'bg-white border border-slate-300'}`}>
        <div className={`p-5 flex items-center justify-between ${isDark ? 'border-b border-slate-700' : 'border-b border-slate-200'}`}>
          <div className="flex items-center gap-3">
            <h3 className={`${isDark ? 'text-white' : 'text-slate-900'} text-xl font-semibold`}>
              {isBatchMode ? 'Batch Deep Analysis' : 'Deep Analysis'}
            </h3>
            {isBatchMode && (
              <span className={`text-sm px-2 py-1 rounded ${isDark ? 'bg-blue-500/20 text-blue-300' : 'bg-blue-100 text-blue-700'}`}>
                {displayNodes.length} images
              </span>
            )}
          </div>
          <button onClick={onClose} className={`${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'} transition-colors`}>
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>

        {/* Batch navigation */}
        {isBatchMode && (
          <>
            <div className={`px-6 py-3 flex items-center justify-between ${isDark ? 'bg-slate-800/50 border-b border-slate-700' : 'bg-slate-50 border-b border-slate-200'}`}>
              <button
                onClick={() => setSelectedNodeIndex(prev => Math.max(0, prev - 1))}
                disabled={selectedNodeIndex === 0}
                className={`px-3 py-1.5 rounded flex items-center gap-2 text-sm font-medium transition-colors ${
                  selectedNodeIndex === 0
                    ? (isDark ? 'bg-slate-800 text-slate-600 cursor-not-allowed' : 'bg-slate-200 text-slate-400 cursor-not-allowed')
                    : (isDark ? 'bg-slate-700 text-slate-200 hover:bg-slate-600' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-300')
                }`}
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="15 18 9 12 15 6"/>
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
                        className={`w-2 h-2 rounded-full transition-all ${
                          idx === selectedNodeIndex ? 'w-6 h-2' : ''
                        } ${
                          isError 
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
                className={`px-3 py-1.5 rounded flex items-center gap-2 text-sm font-medium transition-colors ${
                  selectedNodeIndex === displayNodes.length - 1
                    ? (isDark ? 'bg-slate-800 text-slate-600 cursor-not-allowed' : 'bg-slate-200 text-slate-400 cursor-not-allowed')
                    : (isDark ? 'bg-slate-700 text-slate-200 hover:bg-slate-600' : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-300')
                }`}
              >
                Next
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="9 18 15 12 9 6"/>
                </svg>
              </button>
            </div>
            <div className={`px-6 py-1.5 text-xs text-center ${isDark ? 'bg-slate-800/30 text-slate-500 border-b border-slate-700' : 'bg-slate-100/50 text-slate-500 border-b border-slate-200'}`}>
              Use ← → arrow keys to navigate between images
            </div>
          </>
        )}

        {/* Batch summary */}
        {isBatchMode && (
          <div className={`px-6 py-4 border-b ${isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
            <div className="grid grid-cols-3 gap-4">
              <div className="text-center">
                <div className={`text-2xl font-bold ${isDark ? 'text-green-400' : 'text-green-600'}`}>
                  {displayNodes.filter(n => n.status === 'complete' || (n.analysis?.feedback || n.analysis?.metadata)).length}
                </div>
                <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Completed</div>
              </div>
              <div className="text-center">
                <div className={`text-2xl font-bold ${isDark ? 'text-blue-400' : 'text-blue-600'}`}>
                  {displayNodes.filter(n => n.status === 'processing').length}
                </div>
                <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Processing</div>
              </div>
              <div className="text-center">
                <div className={`text-2xl font-bold ${isDark ? 'text-red-400' : 'text-red-600'}`}>
                  {displayNodes.filter(n => n.status === 'error').length}
                </div>
                <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Errors</div>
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
            onEnhance={() => {
              // No-op for canvas - enhancement is done via context menu
            }}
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


