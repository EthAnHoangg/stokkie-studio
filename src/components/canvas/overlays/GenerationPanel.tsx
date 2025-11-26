import React from 'react';
import { SparklesIcon } from '../../common/icons';
import type { GenerationPanelProps } from '../types/ui';

export const GenerationPanel: React.FC<GenerationPanelProps> = ({
  isDark,
  open,
  onClose,
  generationMode,
  setGenerationMode,
  textPrompt,
  setTextPrompt,
  isEnhancingPrompt,
  onEnhancePrompt,
  genStyle,
  setGenStyle,
  genAspectRatio,
  setGenAspectRatio,
  genQuality,
  setGenQuality,
  genNumImages,
  setGenNumImages,
  isGeneratingInPanel,
  onGenerateFromText,
  referenceImageForAssets,
  onReferenceFileSelected,
  assetObjects,
  setAssetObjects,
  onGenerateAssets,
  generatedResults,
  onClearResults,
  onAddGeneratedToCanvas,
}) => {
  if (!open) return null;

  return (
    <div className={`fixed right-6 top-24 bottom-8 w-[400px] z-50 backdrop-blur-xl border rounded-3xl flex flex-col overflow-hidden shadow-2xl shadow-indigo-500/10 transition-all duration-300 ${isDark ? 'bg-slate-900/80 border-slate-700/50' : 'bg-white/80 border-slate-200/60'
      }`} data-theme={isDark ? 'dark' : 'light'}>
      <div className={`p-6 border-b ${isDark ? 'border-white/5' : 'border-slate-100'}`}>
        <div className="flex items-center justify-between mb-4">
          <h3 className={`text-xl font-display font-bold flex items-center gap-3 ${isDark ? 'text-white' : 'text-slate-900'}`}>
            <div className={`p-2 rounded-xl ${isDark ? 'bg-purple-500/10' : 'bg-purple-50'}`}>
              <SparklesIcon className="w-5 h-5 text-purple-500" />
            </div>
            AI Generation
          </h3>
          <button
            onClick={onClose}
            className={`p-2 rounded-full transition-all duration-200 ${isDark ? 'text-slate-400 hover:text-white hover:bg-white/10' : 'text-slate-400 hover:text-slate-900 hover:bg-slate-100'}`}
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setGenerationMode('text')}
            className={`flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ${generationMode === 'text'
                ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-lg shadow-indigo-500/25'
                : isDark
                  ? 'bg-slate-800/50 text-slate-400 hover:bg-slate-700/50 hover:text-slate-200'
                  : 'bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-700'
              }`}
          >
            Text to Image
          </button>
          <button
            onClick={() => setGenerationMode('assets')}
            className={`flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ${generationMode === 'assets'
                ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-lg shadow-indigo-500/25'
                : isDark
                  ? 'bg-slate-800/50 text-slate-400 hover:bg-slate-700/50 hover:text-slate-200'
                  : 'bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-700'
              }`}
          >
            Asset Generator
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {generationMode === 'text' ? (
          <>
            <div>
              <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Describe Your Image</label>
              <div className="relative group">
                <textarea
                  value={textPrompt}
                  onChange={(e) => setTextPrompt(e.target.value)}
                  placeholder="A serene mountain lake at sunset, with dramatic clouds reflecting on still water, photorealistic style..."
                  className={`w-full h-32 px-4 py-3 rounded-2xl resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all duration-200 ${isDark ? 'bg-slate-900/50 border border-slate-700/50 text-white placeholder-slate-600 focus:bg-slate-900' : 'bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 focus:bg-white'
                    }`}
                  disabled={isGeneratingInPanel}
                />
                <button
                  onClick={onEnhancePrompt}
                  disabled={isEnhancingPrompt || !textPrompt.trim() || isGeneratingInPanel}
                  className="absolute bottom-3 right-3 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold uppercase tracking-wide rounded-lg transition-all flex items-center gap-1.5 shadow-lg shadow-indigo-500/20"
                >
                  {isEnhancingPrompt ? (
                    <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <SparklesIcon className="w-3.5 h-3.5" />
                  )}
                  Enhance
                </button>
              </div>
            </div>

            <div>
              <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Style</label>
              <select
                value={genStyle}
                onChange={(e) => setGenStyle(e.target.value as any)}
                className={`w-full px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none cursor-pointer ${isDark ? 'bg-slate-800/80 border border-slate-700 text-white' : 'bg-white border border-slate-300 text-slate-900'
                  }`}
                disabled={isGeneratingInPanel}
              >
                <option value="photorealistic">Photorealistic</option>
                <option value="artistic">Artistic</option>
                <option value="anime">Anime</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Aspect Ratio</label>
                <select
                  value={genAspectRatio}
                  onChange={(e) => setGenAspectRatio(e.target.value as any)}
                  className={`w-full px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none cursor-pointer ${isDark ? 'bg-slate-800/80 border border-slate-700 text-white' : 'bg-white border border-slate-300 text-slate-900'
                    }`}
                  disabled={isGeneratingInPanel}
                >
                  <option value="1:1">Square (1:1)</option>
                  <option value="16:9">Landscape (16:9)</option>
                  <option value="9:16">Portrait (9:16)</option>
                </select>
              </div>
              <div>
                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Quality</label>
                <select
                  value={genQuality}
                  onChange={(e) => setGenQuality(e.target.value as any)}
                  className={`w-full px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none cursor-pointer ${isDark ? 'bg-slate-800/80 border border-slate-700 text-white' : 'bg-white border border-slate-300 text-slate-900'
                    }`}
                  disabled={isGeneratingInPanel}
                >
                  <option value="standard">Standard</option>
                  <option value="high">High Quality</option>
                </select>
              </div>
            </div>

            <div>
              <label className={`block text-sm font-medium mb-3 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Number of Images</label>
              <div className="flex gap-3">
                {([1, 2, 4] as const).map((num) => (
                  <button
                    key={num}
                    onClick={() => setGenNumImages(num)}
                    disabled={isGeneratingInPanel}
                    className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-all disabled:opacity-50 ${genNumImages === num ? 'bg-indigo-600 text-white' : isDark ? 'bg-slate-800/80 text-slate-400 hover:bg-slate-700/80' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={onGenerateFromText}
              disabled={isGeneratingInPanel || !textPrompt.trim()}
              className="w-full py-4 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:from-indigo-500 hover:via-purple-500 hover:to-pink-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-display font-bold text-lg rounded-2xl transition-all duration-300 transform hover:scale-[1.02] hover:shadow-xl hover:shadow-purple-500/20 flex items-center justify-center gap-2 shadow-lg"
            >
              {isGeneratingInPanel ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Generating...
                </>
              ) : (
                <>Generate Image</>
              )}
            </button>

            <div>
              <p className={`text-xs font-medium mb-2 uppercase tracking-wide ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Example Prompts</p>
              <div className="space-y-2">
                {[
                  'A modern office workspace with natural lighting and plants',
                  'A diverse team of professionals collaborating around a conference table',
                  'Fresh vegetables and fruits arranged on a clean white background',
                  'A scenic mountain landscape during golden hour',
                ].map((example, i) => (
                  <button
                    key={i}
                    onClick={() => setTextPrompt(example)}
                    className={`${isDark ? 'text-slate-400 bg-slate-800/50 hover:bg-slate-800 hover:text-slate-300' : 'text-slate-600 bg-slate-100 hover:bg-slate-200 hover:text-slate-900'} w-full text-left px-3 py-2 text-xs rounded-lg transition-all`}
                    disabled={isGeneratingInPanel}
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <>
            <label className="block">
              <span className={`text-sm font-medium mb-2 block ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Reference Image:</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                id="asset-ref-upload"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) await onReferenceFileSelected(file);
                }}
              />
              <label
                htmlFor="asset-ref-upload"
                className={`block w-full px-4 py-3 rounded-xl cursor-pointer text-center transition-all ${isDark ? 'bg-slate-800/80 border border-slate-700 text-slate-400 hover:bg-slate-700/50' : 'bg-white border border-slate-300 text-slate-600 hover:bg-slate-100'
                  }`}
              >
                {referenceImageForAssets ? '✓ Image Uploaded' : 'Upload Reference Image'}
              </label>
            </label>

            <div>
              <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Objects to Generate</label>
              <textarea
                value={assetObjects}
                onChange={(e) => setAssetObjects(e.target.value)}
                placeholder={'Enter objects (comma-separated)\nExample: sword, shield, health potion, magic wand'}
                className={`w-full h-24 px-4 py-3 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 ${isDark ? 'bg-slate-800/80 border border-slate-700 text-white placeholder-slate-500' : 'bg-white border border-slate-300 text-slate-900 placeholder-slate-400'
                  }`}
                disabled={isGeneratingInPanel}
              />
            </div>

            <button
              onClick={onGenerateAssets}
              disabled={isGeneratingInPanel || !referenceImageForAssets || !assetObjects.trim()}
              className="w-full py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg"
            >
              {isGeneratingInPanel ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Generating...
                </>
              ) : (
                <>Generate Assets</>
              )}
            </button>
          </>
        )}

        <div>
          {generatedResults.length > 0 && (
            <>
              <div className="flex items-center justify-between mb-3">
                <p className={`${isDark ? 'text-slate-400' : 'text-slate-600'} text-xs font-medium uppercase tracking-wide`}>Generated Results</p>
                <button onClick={onClearResults} className={`${isDark ? 'text-slate-500 hover:text-slate-300' : 'text-slate-500 hover:text-slate-700'} text-xs`}>Clear All</button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {generatedResults.map((result) => (
                  <button
                    key={result.id}
                    onClick={() => onAddGeneratedToCanvas(result)}
                    className={`relative group aspect-square rounded-xl overflow-hidden border-2 transition-all ${isDark ? 'border-slate-700 hover:border-indigo-500' : 'border-slate-300 hover:border-indigo-500'}`}
                    title={`Click to add: ${result.prompt}`}
                  >
                    <img src={`data:image/png;base64,${result.base64}`} alt={result.prompt} className="w-full h-full object-cover" />
                    <div className={`absolute inset-0 ${isDark ? 'bg-black/60' : 'bg-black/40'} opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center`}>
                      <div className="text-white text-center p-2">
                        <svg className="w-8 h-8 mx-auto mb-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <line x1="12" y1="5" x2="12" y2="19" />
                          <line x1="5" y1="12" x2="19" y2="12" />
                        </svg>
                        <p className="text-xs">Add to Canvas</p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default GenerationPanel;


