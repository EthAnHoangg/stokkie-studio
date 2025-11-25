import React, { useState } from 'react';
import { useTheme } from '../../../contexts/ThemeContext';

const ImageTextIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
    <circle cx="8.5" cy="8.5" r="1.5" />
    <polyline points="21 15 16 10 5 21" />
    <path d="M12 12h9" />
  </svg>
);

interface ImageVariationModalProps {
  isOpen: boolean;
  imageData: string;
  mimeType: string;
  onConfirm: (prompt: string) => void;
  onCancel: () => void;
}

export const ImageVariationModal: React.FC<ImageVariationModalProps> = ({
  isOpen,
  imageData,
  mimeType,
  onConfirm,
  onCancel
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [variationPrompt, setVariationPrompt] = useState('Create a variation with different lighting and atmosphere');
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const imageUrl = `data:${mimeType};base64,${imageData}`;

  const handleConfirm = () => {
    if (!variationPrompt.trim()) {
      alert('Please provide a description for the variation');
      return;
    }

    setIsProcessing(true);
    onConfirm(variationPrompt.trim());
  };

  const examplePrompts = [
    'Transform into a cyberpunk city at night with neon lights',
    'Convert to watercolor painting style',
    'Make it look like a vintage photograph from the 1970s',
    'Add dramatic sunset lighting and warm tones',
    'Transform into a fantasy art style with magical elements',
    'Convert to black and white with high contrast'
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xl transition-all duration-300">
      <div className={`border rounded-3xl shadow-2xl shadow-indigo-500/10 max-w-5xl w-full mx-4 overflow-hidden max-h-[90vh] flex flex-col transition-all duration-300 ${isDark
        ? 'bg-[#0B0F19]/90 border-indigo-500/20 backdrop-blur-md'
        : 'bg-white/95 border-indigo-200/50 backdrop-blur-md'
        } bg-gradient-to-b from-indigo-500/5 to-transparent`}>
        {/* Header */}
        <div className={`p-6 border-b ${isDark ? 'border-indigo-500/10' : 'border-indigo-100/50'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isDark ? 'bg-indigo-500/10' : 'bg-indigo-50'}`}>
                <ImageTextIcon className="w-6 h-6 text-indigo-500" />
              </div>
              <div>
                <h3 className={`text-2xl font-display font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Create Image Variation
                </h3>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Describe how you want to transform this image
                </p>
              </div>
            </div>
            <button
              onClick={onCancel}
              disabled={isProcessing}
              className={`p-2 rounded-full transition-all duration-200 disabled:opacity-50 ${isDark ? 'text-slate-400 hover:text-white hover:bg-white/10' : 'text-slate-400 hover:text-slate-900 hover:bg-slate-100'
                }`}
            >
              <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Source Image */}
            <div className="space-y-4">
              <h3 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Source Image
              </h3>
              <div className={`relative rounded-2xl overflow-hidden border-2 shadow-lg ${isDark ? 'border-slate-700/50 shadow-black/20' : 'border-slate-300 shadow-slate-200'
                }`}>
                <img src={imageUrl} alt="Source" className="w-full aspect-square object-cover" />
              </div>
              <div className={`rounded-xl p-5 ${isDark ? 'bg-indigo-500/10 border border-indigo-500/20' : 'bg-indigo-50 border border-indigo-200/60'
                }`}>
                <h4 className={`text-sm font-bold mb-2 ${isDark ? 'text-indigo-300' : 'text-indigo-700'
                  }`}>
                  💡 How it works:
                </h4>
                <ul className={`text-sm space-y-2 ${isDark ? 'text-indigo-200' : 'text-indigo-800'}`}>
                  <li>• AI analyzes your source image</li>
                  <li>• Creates variations based on your description</li>
                  <li>• Maintains core structure while transforming</li>
                  <li>• Generates a unique artistic interpretation</li>
                </ul>
              </div>
            </div>

            {/* Right: Generation Controls */}
            <div className="space-y-6">
              <h3 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Describe the Variation
              </h3>

              <div className="flex flex-col gap-2">
                <label htmlFor="variation-prompt" className={`block text-sm font-medium ${isDark ? 'text-slate-300' : 'text-slate-700'
                  }`}>
                  How should AI transform this image?
                </label>
                <div className="relative">
                  <textarea
                    id="variation-prompt"
                    value={variationPrompt}
                    onChange={(e) => setVariationPrompt(e.target.value)}
                    placeholder="Transform into a cyberpunk city at night with neon lights and rain..."
                    rows={6}
                    className={`w-full px-4 py-3 rounded-xl resize-none transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 ${isDark
                      ? 'bg-slate-900/50 border border-slate-700/50 text-white placeholder-slate-600 focus:bg-slate-900'
                      : 'bg-white border border-slate-300 text-slate-900 placeholder-slate-400 focus:bg-white'
                      }`}
                    disabled={isProcessing}
                  />
                  <div className={`absolute bottom-3 right-3 text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'
                    }`}>
                    {variationPrompt.length} / 1000
                  </div>
                </div>
              </div>

              {/* Example Prompts */}
              <div>
                <label className={`block text-sm font-medium mb-3 ${isDark ? 'text-slate-300' : 'text-slate-700'
                  }`}>
                  Or try these examples:
                </label>
                <div className="grid grid-cols-1 gap-2 max-h-60 overflow-y-auto pr-2">
                  {examplePrompts.map((example, index) => (
                    <button
                      key={index}
                      onClick={() => setVariationPrompt(example)}
                      disabled={isProcessing}
                      className={`text-left px-4 py-3 rounded-xl text-sm transition-all duration-200 disabled:opacity-50 ${isDark
                        ? 'bg-slate-800/30 hover:bg-slate-800/50 text-slate-300 border border-slate-700/50 hover:border-indigo-500/50 hover:text-white'
                        : 'bg-slate-50 hover:bg-white text-slate-600 border border-slate-300/60 hover:border-indigo-400 hover:text-slate-900 hover:shadow-sm'
                        }`}
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className={`p-6 border-t ${isDark ? 'border-indigo-500/10 bg-slate-900/30' : 'border-indigo-100/50 bg-slate-50/50'
          }`}>
          <div className="flex justify-end gap-3">
            <button
              onClick={onCancel}
              disabled={isProcessing}
              className={`px-6 py-3 text-sm font-bold rounded-xl transition-all duration-200 disabled:opacity-50 ${isDark
                ? 'text-slate-300 hover:text-white hover:bg-white/10'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              disabled={isProcessing || !variationPrompt.trim()}
              className="px-8 py-3 text-sm font-bold text-white bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:from-indigo-500 hover:via-purple-500 hover:to-pink-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-all duration-300 shadow-lg hover:shadow-purple-500/25 transform hover:scale-[1.02] flex items-center gap-2"
            >
              {isProcessing ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <ImageTextIcon className="w-4 h-4" />
                  Generate Variation
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

