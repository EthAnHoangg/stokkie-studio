import React from 'react';
import { SparklesIcon } from '../../common/icons';

interface AssetGenerationModalProps {
  isOpen: boolean;
  stage: 'analyzing' | 'selecting';
  suggestions: string[];
  selected: Set<string>;
  customAsset: string;
  onCustomAssetChange: (value: string) => void;
  onAddCustomAsset: () => void;
  onToggleAsset: (asset: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export const AssetGenerationModal: React.FC<AssetGenerationModalProps> = ({
  isOpen,
  stage,
  suggestions,
  selected,
  customAsset,
  onCustomAssetChange,
  onAddCustomAsset,
  onToggleAsset,
  onConfirm,
  onCancel
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700 rounded-2xl shadow-2xl max-w-2xl w-full mx-4 overflow-hidden">
        {stage === 'analyzing' ? (
          <div className="p-8 text-center">
            <div className="mb-6">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-500/20 rounded-full mb-4 animate-pulse">
                <SparklesIcon className="w-8 h-8 text-blue-400" />
              </div>
              <h3 className="text-2xl font-bold text-white mb-2">Analyzing Style...</h3>
              <p className="text-slate-400">AI is analyzing your image to suggest relevant assets</p>
            </div>
            
            <div className="flex justify-center gap-2">
              <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        ) : (
          <div className="flex flex-col max-h-[80vh]">
            <div className="p-6 border-b border-slate-700">
              <h3 className="text-2xl font-bold text-white mb-2">Select Assets to Generate</h3>
              <p className="text-slate-400">Choose which assets you want to create based on your image style</p>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1">
              {/* Custom Asset Input */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-slate-300 mb-2">Add Custom Asset</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customAsset}
                    onChange={(e) => onCustomAssetChange(e.target.value)}
                    placeholder="Enter custom asset name..."
                    className="flex-1 px-4 py-2 bg-slate-800/80 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    onKeyPress={(e) => e.key === 'Enter' && onAddCustomAsset()}
                  />
                  <button
                    onClick={onAddCustomAsset}
                    disabled={!customAsset.trim()}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {suggestions.map((suggestion) => (
                  <label
                    key={suggestion}
                    className={`
                      relative flex items-center gap-3 p-4 rounded-lg border-2 transition-all cursor-pointer
                      ${selected.has(suggestion)
                        ? 'border-blue-500 bg-blue-500/10'
                        : 'border-slate-700 bg-slate-800/50 hover:border-slate-600'
                      }
                    `}
                  >
                    <input
                      type="checkbox"
                      checked={selected.has(suggestion)}
                      onChange={() => onToggleAsset(suggestion)}
                      className="w-5 h-5 text-blue-500 bg-slate-700 border-slate-600 rounded focus:ring-2 focus:ring-blue-500"
                    />
                    <span className="text-sm font-medium text-white capitalize">{suggestion}</span>
                    {selected.has(suggestion) && (
                      <svg className="absolute top-2 right-2 w-4 h-4 text-blue-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </label>
                ))}
              </div>
              
              <div className="mt-4 p-4 bg-slate-800/50 border border-slate-700 rounded-lg">
                <p className="text-sm text-slate-400">
                  💡 <span className="font-semibold text-slate-300">Tip:</span> Selected assets will be generated as child nodes connected to your image
                </p>
              </div>
            </div>
            
            <div className="p-6 border-t border-slate-700 flex justify-between items-center bg-slate-900/50">
              <div className="text-sm text-slate-400">
                {selected.size} asset{selected.size !== 1 ? 's' : ''} selected
              </div>
              <div className="flex gap-3">
                <button
                  onClick={onCancel}
                  className="px-6 py-2.5 text-sm font-medium text-slate-300 bg-slate-700 hover:bg-slate-600 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={onConfirm}
                  disabled={selected.size === 0}
                  className="px-6 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-all shadow-lg hover:shadow-blue-500/50"
                >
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

