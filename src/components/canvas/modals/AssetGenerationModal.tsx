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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xl transition-all duration-300">
      <div className={`${isDark ? 'bg-[#0B0F19]/90 border-indigo-500/20 backdrop-blur-md' : 'bg-white/95 border-indigo-200/50 backdrop-blur-md'} border rounded-3xl shadow-2xl shadow-indigo-500/10 max-w-2xl w-full mx-4 overflow-hidden transition-all duration-300 bg-gradient-to-b from-indigo-500/5 to-transparent`}>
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
            <div className={`p-6 border-b ${isDark ? 'border-indigo-500/10' : 'border-indigo-100/50'}`}>
              <h3 className={`${isDark ? 'text-white' : 'text-slate-900'} text-2xl font-display font-bold mb-2`}>Select Assets to Generate</h3>
              <p className={isDark ? 'text-slate-400' : 'text-slate-500'}>Choose which assets you want to create based on your image style</p>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              <div className="mb-6">
                <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Add Custom Asset</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customAsset}
                    onChange={(e) => onCustomAssetChange(e.target.value)}
                    placeholder="Enter custom asset name..."
                    className={`flex-1 px-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all duration-200 ${isDark ? 'bg-slate-900/50 border border-slate-700/50 text-white placeholder-slate-600 focus:bg-slate-900' : 'bg-white border border-slate-300 text-slate-900 placeholder-slate-400 focus:bg-white'}`}
                    onKeyPress={(e) => { if (e.key === 'Enter') onAddCustomAsset(); }}
                  />
                  <button onClick={onAddCustomAsset} disabled={!customAsset.trim()} className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-all shadow-lg shadow-indigo-500/20">Add</button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {suggestions.map((suggestion) => (
                  <label key={suggestion} className={`relative flex items-center gap-3 p-4 rounded-xl border transition-all duration-200 cursor-pointer ${selected.has(suggestion) ? 'border-indigo-500 bg-indigo-500/10 shadow-lg shadow-indigo-500/10' : isDark ? 'border-slate-700/50 bg-slate-800/30 hover:bg-slate-800/50 hover:border-slate-600' : 'border-slate-300/60 bg-slate-50 hover:bg-white hover:border-slate-300'}`}>
                    <input
                      type="checkbox"
                      checked={selected.has(suggestion)}
                      onChange={(e) => onToggleSuggestion(suggestion, e.target.checked)}
                      className={`w-5 h-5 text-indigo-600 rounded-md focus:ring-2 focus:ring-indigo-500/50 ${isDark ? 'bg-slate-900 border-slate-600' : 'bg-white border-slate-300'}`}
                    />
                    <span className={`text-sm font-medium capitalize ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>{suggestion}</span>
                    {selected.has(suggestion) && (
                      <svg className="absolute top-2 right-2 w-4 h-4 text-indigo-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </label>
                ))}
              </div>

              <div className={`${isDark ? 'bg-indigo-500/10 border border-indigo-500/20' : 'bg-indigo-50 border border-indigo-100'} mt-4 p-4 rounded-xl`}>
                <p className={`text-sm ${isDark ? 'text-indigo-200' : 'text-indigo-800'}`}>
                  💡 <span className="font-bold">Tip:</span> Selected assets will be generated as child nodes connected to your image
                </p>
              </div>
            </div>

            <div className={`${isDark ? 'border-indigo-500/10 bg-slate-900/30' : 'border-indigo-100/50 bg-slate-50/50'} p-6 border-t flex justify-between items-center backdrop-blur-xl`}>
              <div className={`${isDark ? 'text-slate-400' : 'text-slate-500'} text-xs font-medium uppercase tracking-wide`}>
                {selected.size} asset{selected.size !== 1 ? 's' : ''} selected
              </div>
              <div className="flex gap-3">
                <button onClick={onClose} className={`${isDark ? 'text-slate-300 hover:text-white hover:bg-white/10' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'} px-6 py-3 text-sm font-bold rounded-xl transition-all duration-200`}>
                  Cancel
                </button>
                <button onClick={onConfirm} disabled={selected.size === 0} className="px-8 py-3 text-sm font-bold text-white bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:from-indigo-500 hover:via-purple-500 hover:to-pink-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-all duration-300 shadow-lg hover:shadow-purple-500/25 transform hover:scale-[1.02]">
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


