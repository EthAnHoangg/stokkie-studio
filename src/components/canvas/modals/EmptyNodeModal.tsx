import React from 'react';
import { UploadIcon, SparklesIcon } from '../../common/icons';

interface EmptyNodeModalProps {
  isOpen: boolean;
  isDark: boolean;
  onClose: () => void;
  onUpload: (file: File) => void;
  onOpenGenerate: () => void;
}

export const EmptyNodeModal: React.FC<EmptyNodeModalProps> = ({ isOpen, isDark, onClose, onUpload, onOpenGenerate }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xl transition-all duration-300">
      <div className={`${isDark ? 'bg-[#0B0F19]/90 border-indigo-500/20 backdrop-blur-md' : 'bg-white/95 border-indigo-200/50 backdrop-blur-md'} border rounded-3xl shadow-2xl shadow-indigo-500/10 max-w-md w-full mx-4 overflow-hidden transition-all duration-300 bg-gradient-to-b from-indigo-500/5 to-transparent`}>
        <div className={`p-6 border-b ${isDark ? 'border-indigo-500/10' : 'border-indigo-100/50'}`}>
          <h3 className={`${isDark ? 'text-white' : 'text-slate-900'} text-2xl font-display font-bold mb-2`}>Add Content to Node</h3>
          <p className={`${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Choose how you want to fill this node</p>
        </div>

        <div className="p-6 space-y-4">
          <label htmlFor="empty-node-upload" className={`${isDark ? 'border-slate-700/50 bg-slate-800/30 hover:border-indigo-500/50 hover:bg-indigo-500/10 hover:shadow-lg hover:shadow-indigo-500/10' : 'border-slate-300/60 bg-slate-50/50 hover:border-indigo-500/50 hover:bg-indigo-50 hover:shadow-lg hover:shadow-indigo-500/10'} block p-6 rounded-2xl border-2 cursor-pointer transition-all duration-300 group transform hover:scale-[1.02]`}>
            <div className="flex items-center gap-5">
              <div className={`${isDark ? 'bg-indigo-500/10 group-hover:bg-indigo-500/20' : 'bg-indigo-50 group-hover:bg-indigo-100'} w-14 h-14 rounded-2xl flex items-center justify-center transition-colors`}>
                <UploadIcon className={`${isDark ? 'text-indigo-400' : 'text-indigo-600'} w-7 h-7`} />
              </div>
              <div>
                <h4 className={`${isDark ? 'text-white' : 'text-slate-900'} text-lg font-bold mb-1`}>Upload Image</h4>
                <p className={`${isDark ? 'text-slate-400' : 'text-slate-500'} text-sm`}>Choose an image from your computer</p>
              </div>
            </div>
            <input id="empty-node-upload" type="file" accept="image/*" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) { onUpload(file); e.target.value = ''; } }} />
          </label>

          <button onClick={onOpenGenerate} className={`${isDark ? 'border-slate-700/50 bg-slate-800/30 hover:border-purple-500/50 hover:bg-purple-500/10 hover:shadow-lg hover:shadow-purple-500/10' : 'border-slate-300/60 bg-slate-50/50 hover:border-purple-500/50 hover:bg-purple-50 hover:shadow-lg hover:shadow-purple-500/10'} w-full p-6 rounded-2xl border-2 transition-all duration-300 group text-left transform hover:scale-[1.02]`}>
            <div className="flex items-center gap-5">
              <div className={`${isDark ? 'bg-purple-500/10 group-hover:bg-purple-500/20' : 'bg-purple-50 group-hover:bg-purple-100'} w-14 h-14 rounded-2xl flex items-center justify-center transition-colors`}>
                <SparklesIcon className={`${isDark ? 'text-purple-400' : 'text-purple-600'} w-7 h-7`} />
              </div>
              <div>
                <h4 className={`${isDark ? 'text-white' : 'text-slate-900'} text-lg font-bold mb-1`}>Generate from Text</h4>
                <p className={`${isDark ? 'text-slate-400' : 'text-slate-500'} text-sm`}>Create an image using AI description</p>
              </div>
            </div>
          </button>
        </div>

        <div className={`${isDark ? 'border-indigo-500/10 bg-slate-900/30' : 'border-indigo-100/50 bg-slate-50/50'} p-6 border-t backdrop-blur-xl`}>
          <button onClick={onClose} className={`${isDark ? 'text-slate-300 hover:text-white hover:bg-white/10' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'} w-full px-6 py-3 text-sm font-bold rounded-xl transition-all duration-200`}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

export default EmptyNodeModal;


