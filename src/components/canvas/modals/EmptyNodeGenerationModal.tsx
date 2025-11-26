import React from 'react';
import { SparklesIcon } from '../../common/icons';

interface EmptyNodeGenerationModalProps {
  isOpen: boolean;
  isDark: boolean;
  prompt: string;
  style: 'photorealistic' | 'artistic' | 'anime';
  aspectRatio: '1:1' | '16:9' | '9:16';
  quality: 'standard' | 'high';
  isGenerating: boolean;
  onClose: () => void;
  onChangePrompt: (v: string) => void;
  onChangeStyle: (v: 'photorealistic' | 'artistic' | 'anime') => void;
  onChangeAspect: (v: '1:1' | '16:9' | '9:16') => void;
  onChangeQuality: (v: 'standard' | 'high') => void;
  onGenerate: () => void;
}

export const EmptyNodeGenerationModal: React.FC<EmptyNodeGenerationModalProps> = ({
  isOpen,
  isDark,
  prompt,
  style,
  aspectRatio,
  quality,
  isGenerating,
  onClose,
  onChangePrompt,
  onChangeStyle,
  onChangeAspect,
  onChangeQuality,
  onGenerate
}) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xl flex items-center justify-center z-50 p-4 transition-all duration-300">
      <div className={`w-full max-w-md border rounded-3xl overflow-hidden shadow-2xl shadow-indigo-500/10 transition-all duration-300 ${isDark ? 'bg-[#0B0F19]/90 border-indigo-500/20 backdrop-blur-md' : 'bg-white/95 border-indigo-200/50 backdrop-blur-md'} bg-gradient-to-b from-indigo-500/5 to-transparent`}>
        <div className={`p-6 border-b ${isDark ? 'border-indigo-500/10' : 'border-indigo-100/50'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isDark ? 'bg-purple-500/10' : 'bg-purple-50'}`}>
                <SparklesIcon className="w-5 h-5 text-purple-500" />
              </div>
              <div>
                <h3 className={`text-xl font-display font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>Generate Image</h3>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Create an image for this node</p>
              </div>
            </div>
            <button onClick={onClose} className={`p-2 rounded-full transition-all duration-200 ${isDark ? 'text-slate-400 hover:text-white hover:bg-white/10' : 'text-slate-400 hover:text-slate-900 hover:bg-slate-100'}`}>
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div>
            <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Describe Your Image</label>
            <textarea value={prompt} onChange={(e) => onChangePrompt(e.target.value)} placeholder="A serene mountain lake at sunset..." className={`w-full h-24 px-4 py-3 border rounded-2xl resize-none focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all duration-200 ${isDark ? 'bg-slate-900/50 border-slate-700/50 text-white placeholder-slate-600 focus:bg-slate-900' : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:bg-white'}`} disabled={isGenerating} />
          </div>

          <div>
            <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Style</label>
            <select value={style} onChange={(e) => onChangeStyle(e.target.value as any)} className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/50 appearance-none cursor-pointer transition-all duration-200 ${isDark ? 'bg-slate-900/50 border-slate-700/50 text-white focus:bg-slate-900' : 'bg-white border-slate-300 text-slate-900 focus:bg-white'}`} disabled={isGenerating}>
              <option value="photorealistic">Photorealistic</option>
              <option value="artistic">Artistic</option>
              <option value="anime">Anime</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Aspect Ratio</label>
              <select value={aspectRatio} onChange={(e) => onChangeAspect(e.target.value as any)} className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/50 appearance-none cursor-pointer transition-all duration-200 ${isDark ? 'bg-slate-900/50 border-slate-700/50 text-white focus:bg-slate-900' : 'bg-white border-slate-300 text-slate-900 focus:bg-white'}`} disabled={isGenerating}>
                <option value="1:1">Square (1:1)</option>
                <option value="16:9">Landscape (16:9)</option>
                <option value="9:16">Portrait (9:16)</option>
              </select>
            </div>
            <div>
              <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Quality</label>
              <select value={quality} onChange={(e) => onChangeQuality(e.target.value as any)} className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/50 appearance-none cursor-pointer transition-all duration-200 ${isDark ? 'bg-slate-900/50 border-slate-700/50 text-white focus:bg-slate-900' : 'bg-white border-slate-300 text-slate-900 focus:bg-white'}`} disabled={isGenerating}>
                <option value="standard">Standard</option>
                <option value="high">High Quality</option>
              </select>
            </div>
          </div>

          <button onClick={onGenerate} disabled={isGenerating || !prompt.trim()} className="w-full py-4 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:from-indigo-500 hover:via-purple-500 hover:to-pink-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-display font-bold text-lg rounded-2xl transition-all duration-300 shadow-lg hover:shadow-purple-500/25 transform hover:scale-[1.02] flex items-center justify-center gap-2">
            {isGenerating ? (
              <>
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Generating...
              </>
            ) : (
              <>Generate Image</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default EmptyNodeGenerationModal;


