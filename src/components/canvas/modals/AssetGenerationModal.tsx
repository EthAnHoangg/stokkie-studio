import React from 'react';
import { SparklesIcon } from '../../common/icons';

interface AssetGenerationModalProps {
  isOpen: boolean;
  isDark: boolean;
  stage: 'analyzing' | 'selecting';
  suggestions: string[];
  selected: Set<string>;
  customAsset: string;
  onClose: () => void;
  onToggleSuggestion: (suggestion: string, checked: boolean) => void;
  onAddCustomAsset: () => void;
  onCustomAssetChange: (value: string) => void;
  onConfirm: () => void;
}

export const AssetGenerationModal: React.FC<AssetGenerationModalProps> = ({
  isOpen,
  isDark,
  stage,
  suggestions,
  selected,
  customAsset,
  onClose,
  onToggleSuggestion,
  onAddCustomAsset,
  onCustomAssetChange,
  onConfirm
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className={`${isDark ? 'bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700' : 'bg-gradient-to-br from-white to-slate-50 border border-slate-300'} rounded-2xl shadow-2xl max-w-2xl w-full mx-4 overflow-hidden`}>
        {stage === 'analyzing' ? (
          <div className="p-8 text-center">
            <div className="mb-6">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-500/20 rounded-full mb-4 animate-pulse">
                <SparklesIcon className="w-8 h-8 text-blue-400" />
              </div>
              <h3 className={`${isDark ? 'text-white' : 'text-slate-900'} text-2xl font-bold mb-2`}>Analyzing Style...</h3>
              <p className={isDark ? 'text-slate-400' : 'text-slate-600'}>AI is analyzing your image to suggest relevant assets</p>
            </div>
            <div className="flex justify-center gap-2">
              <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        ) : (
          <div className="flex flex-col max-h-[80vh]">
            <div className={`p-6 border-b ${isDark ? 'border-slate-700' : 'border-slate-300'}`}>
              <h3 className={`${isDark ? 'text-white' : 'text-slate-900'} text-2xl font-bold mb-2`}>Select Assets to Generate</h3>
              <p className={isDark ? 'text-slate-400' : 'text-slate-600'}>Choose which assets you want to create based on your image style</p>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              <div className="mb-6">
                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Add Custom Asset</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customAsset}
                    onChange={(e) => onCustomAssetChange(e.target.value)}
                    placeholder="Enter custom asset name..."
                    className={`flex-1 px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${isDark ? 'bg-slate-800/80 border border-slate-700 text-white placeholder-slate-500 focus:border-transparent' : 'bg-white border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-500'}`}
                    onKeyPress={(e) => { if (e.key === 'Enter') onAddCustomAsset(); }}
                  />
                  <button onClick={onAddCustomAsset} disabled={!customAsset.trim()} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors">Add</button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {suggestions.map((suggestion) => (
                  <label key={suggestion} className={`relative flex items-center gap-3 p-4 rounded-lg border-2 transition-all cursor-pointer ${selected.has(suggestion) ? 'border-blue-500 bg-blue-500/10' : isDark ? 'border-slate-700 bg-slate-800/50 hover:border-slate-600' : 'border-slate-300 bg-slate-100 hover:border-slate-400'}`}>
                    <input
                      type="checkbox"
                      checked={selected.has(suggestion)}
                      onChange={(e) => onToggleSuggestion(suggestion, e.target.checked)}
                      className={`w-5 h-5 text-blue-500 rounded focus:ring-2 focus:ring-blue-500 ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-300'}`}
                    />
                    <span className={`text-sm font-medium capitalize ${isDark ? 'text-white' : 'text-slate-900'}`}>{suggestion}</span>
                    {selected.has(suggestion) && (
                      <svg className="absolute top-2 right-2 w-4 h-4 text-blue-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </label>
                ))}
              </div>

              <div className={`${isDark ? 'bg-slate-800/50 border border-slate-700' : 'bg-slate-100 border border-slate-300'} mt-4 p-4 rounded-lg`}>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  💡 <span className={`font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Tip:</span> Selected assets will be generated as child nodes connected to your image
                </p>
              </div>
            </div>

            <div className={`${isDark ? 'border-slate-700 bg-slate-900/50' : 'border-slate-300 bg-slate-50'} p-6 border-t flex justify-between items-center`}>
              <div className={`${isDark ? 'text-slate-400' : 'text-slate-600'} text-sm`}>
                {selected.size} asset{selected.size !== 1 ? 's' : ''} selected
              </div>
              <div className="flex gap-3">
                <button onClick={onClose} className={`${isDark ? 'text-slate-300 bg-slate-700 hover:bg-slate-600' : 'text-slate-700 bg-slate-200 hover:bg-slate-300'} px-6 py-2.5 text-sm font-medium rounded-lg transition-colors`}>
                  Cancel
                </button>
                <button onClick={onConfirm} disabled={selected.size === 0} className="px-6 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-all shadow-lg hover:shadow-blue-500/50">
                  Generate {selected.size > 0 && `(${selected.size})`}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AssetGenerationModal;


