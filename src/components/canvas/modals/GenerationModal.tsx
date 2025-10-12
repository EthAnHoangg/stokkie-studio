import React from 'react';
import { SparklesIcon } from '../../common/icons';

interface GenerationModalProps {
  isOpen: boolean;
  prompt: string;
  style: 'photorealistic' | 'artistic' | 'anime';
  aspectRatio: '1:1' | '16:9' | '9:16';
  quality: 'standard' | 'high';
  isGenerating: boolean;
  onPromptChange: (value: string) => void;
  onStyleChange: (value: 'photorealistic' | 'artistic' | 'anime') => void;
  onAspectRatioChange: (value: '1:1' | '16:9' | '9:16') => void;
  onQualityChange: (value: 'standard' | 'high') => void;
  onGenerate: () => void;
  onCancel: () => void;
}

export const GenerationModal: React.FC<GenerationModalProps> = ({
  isOpen,
  prompt,
  style,
  aspectRatio,
  quality,
  isGenerating,
  onPromptChange,
  onStyleChange,
  onAspectRatioChange,
  onQualityChange,
  onGenerate,
  onCancel
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-xl overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-slate-700">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-purple-600 rounded-lg flex items-center justify-center">
                <SparklesIcon className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-white">Generate Image</h3>
                <p className="text-sm text-slate-400">Create an image for this node</p>
              </div>
            </div>
            <button
              onClick={onCancel}
              className="text-slate-400 hover:text-white transition-colors"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Prompt Input */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Describe Your Image
            </label>
            <textarea
              value={prompt}
              onChange={(e) => onPromptChange(e.target.value)}
              placeholder="A serene mountain lake at sunset, with dramatic clouds reflecting on still water..."
              className="w-full h-24 px-4 py-3 bg-slate-800/80 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent resize-none"
              disabled={isGenerating}
            />
          </div>

          {/* Style */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Style</label>
            <select
              value={style}
              onChange={(e) => onStyleChange(e.target.value as any)}
              className="w-full px-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500 appearance-none cursor-pointer"
              disabled={isGenerating}
            >
              <option value="photorealistic">Photorealistic</option>
              <option value="artistic">Artistic</option>
              <option value="anime">Anime</option>
            </select>
          </div>

          {/* Aspect Ratio and Quality */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">Aspect Ratio</label>
              <select
                value={aspectRatio}
                onChange={(e) => onAspectRatioChange(e.target.value as any)}
                className="w-full px-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500 appearance-none cursor-pointer"
                disabled={isGenerating}
              >
                <option value="1:1">Square (1:1)</option>
                <option value="16:9">Landscape (16:9)</option>
                <option value="9:16">Portrait (9:16)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">Quality</label>
              <select
                value={quality}
                onChange={(e) => onQualityChange(e.target.value as any)}
                className="w-full px-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500 appearance-none cursor-pointer"
                disabled={isGenerating}
              >
                <option value="standard">Standard</option>
                <option value="high">High Quality</option>
              </select>
            </div>
          </div>

          {/* Generate Button */}
          <button
            onClick={onGenerate}
            disabled={isGenerating || !prompt.trim()}
            className="w-full py-3.5 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg"
          >
            {isGenerating ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Generating...
              </>
            ) : (
              'Generate Image'
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

