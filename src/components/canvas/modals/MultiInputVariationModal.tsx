import React, { useState } from 'react';
import { useTheme } from '../../../contexts/ThemeContext';
import { MergeIcon } from '../../common/icons';

interface MultiInputVariationModalProps {
  isOpen: boolean;
  images: Array<{
    nodeId: string;
    imageData: string;
    mimeType: string;
  }>;
  onConfirm: (prompt: string, orderedNodeIds: [string, string], templateType?: 'blend' | 'style-transfer' | 'combine') => void;
  onCancel: () => void;
}

export const MultiInputVariationModal: React.FC<MultiInputVariationModalProps> = ({
  isOpen,
  images,
  onConfirm,
  onCancel
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [selectedTemplate, setSelectedTemplate] = useState<'blend' | 'style-transfer' | 'combine' | 'custom'>('blend');
  const [customPrompt, setCustomPrompt] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSwapped, setIsSwapped] = useState(false);

  if (!isOpen || images.length !== 2) return null;

  // Apply swap if needed - swap the image order
  const displayImages = isSwapped ? [images[1], images[0]] : images;
  const image1Url = `data:${displayImages[0].mimeType};base64,${displayImages[0].imageData}`;
  const image2Url = `data:${displayImages[1].mimeType};base64,${displayImages[1].imageData}`;

  const templates = [
    {
      id: 'blend' as const,
      name: 'Blend Images',
      description: 'Seamlessly combine both images into a unified composition',
      icon: '🎨',
      prompt: 'Create a seamless blend of these two images, combining their visual elements, colors, and composition into a unified artistic result.'
    },
    {
      id: 'style-transfer' as const,
      name: 'Style Transfer',
      description: 'Apply style from Image 2 to content of Image 1',
      icon: '✨',
      prompt: 'Apply the artistic style, color palette, and aesthetic from Image 2 to the content and composition of Image 1.'
    },
    {
      id: 'combine' as const,
      name: 'Combine Elements',
      description: 'Merge key features from both images',
      icon: '⚡',
      prompt: 'Combine key elements, subjects, and interesting features from both images into a single cohesive new image.'
    }
  ];

  const handleConfirm = () => {
    const finalPrompt = selectedTemplate === 'custom'
      ? customPrompt.trim()
      : templates.find(t => t.id === selectedTemplate)!.prompt;

    if (!finalPrompt) {
      alert('Please provide instructions for how to combine the images');
      return;
    }

    setIsProcessing(true);
    const templateType = selectedTemplate === 'custom' ? undefined : selectedTemplate;

    // Pass the ordered node IDs based on swap state
    const orderedNodeIds: [string, string] = isSwapped
      ? [images[1].nodeId, images[0].nodeId]
      : [images[0].nodeId, images[1].nodeId];

    onConfirm(finalPrompt, orderedNodeIds, templateType);
  };

  const currentPrompt = selectedTemplate === 'custom'
    ? customPrompt
    : templates.find(t => t.id === selectedTemplate)?.prompt || '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xl transition-all duration-300">
      <div className={`border rounded-3xl shadow-2xl shadow-indigo-500/10 max-w-6xl w-full mx-4 overflow-hidden max-h-[90vh] flex flex-col transition-all duration-300 ${isDark
        ? 'bg-[#0B0F19]/90 border-indigo-500/20 backdrop-blur-md'
        : 'bg-white/95 border-indigo-200/50 backdrop-blur-md'
        } bg-gradient-to-b from-indigo-500/5 to-transparent`}>
        {/* Header */}
        <div className={`p-6 border-b ${isDark ? 'border-indigo-500/10' : 'border-indigo-100/50'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isDark ? 'bg-purple-500/10' : 'bg-purple-50'
                }`}>
                <MergeIcon className={`w-6 h-6 ${isDark ? 'text-purple-400' : 'text-purple-600'}`} />
              </div>
              <div>
                <h3 className={`text-2xl font-display font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Multi-Input Variation
                </h3>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Combine 2 images using AI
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
          <div className="space-y-6">
            {/* Source Images */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className={`text-lg font-semibold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                  Source Images
                </h3>
                <button
                  onClick={() => setIsSwapped(!isSwapped)}
                  disabled={isProcessing}
                  className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-all duration-200 disabled:opacity-50 ${isDark
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900'
                    }`}
                  title="Swap Image 1 and Image 2"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="17 1 21 5 17 9" />
                    <path d="M3 11V9a4 4 0 0 1 4-4h14" />
                    <polyline points="7 23 3 19 7 15" />
                    <path d="M21 13v2a4 4 0 0 1-4 4H3" />
                  </svg>
                  Swap Images
                </button>
              </div>
              <div className="grid grid-cols-2 gap-4">
                {/* Image 1 */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <div className={`text-sm font-medium px-3 py-1 rounded-full inline-block ${isDark ? 'bg-indigo-500/20 text-indigo-300' : 'bg-indigo-100 text-indigo-700'
                      }`}>
                      Image 1
                    </div>
                    <span className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                      (Selected {isSwapped ? '2nd' : '1st'})
                    </span>
                  </div>
                  <div className={`relative rounded-2xl overflow-hidden border-2 shadow-lg ${isDark ? 'border-indigo-500/50 shadow-indigo-500/10' : 'border-indigo-300 shadow-indigo-500/10'
                    }`}>
                    <img src={image1Url} alt="Source 1" className="w-full aspect-video object-cover" />
                    <div className={`absolute top-3 left-3 w-8 h-8 rounded-full flex items-center justify-center font-bold text-white shadow-lg ${isDark ? 'bg-indigo-600' : 'bg-indigo-500'
                      }`}>
                      1
                    </div>
                  </div>
                </div>

                {/* Image 2 */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <div className={`text-sm font-medium px-3 py-1 rounded-full inline-block ${isDark ? 'bg-purple-500/20 text-purple-300' : 'bg-purple-100 text-purple-700'
                      }`}>
                      Image 2
                    </div>
                    <span className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                      (Selected {isSwapped ? '1st' : '2nd'})
                    </span>
                  </div>
                  <div className={`relative rounded-2xl overflow-hidden border-2 shadow-lg ${isDark ? 'border-purple-500/50 shadow-purple-500/10' : 'border-purple-300 shadow-purple-500/10'
                    }`}>
                    <img src={image2Url} alt="Source 2" className="w-full aspect-video object-cover" />
                    <div className={`absolute top-3 left-3 w-8 h-8 rounded-full flex items-center justify-center font-bold text-white shadow-lg ${isDark ? 'bg-purple-600' : 'bg-purple-500'
                      }`}>
                      2
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Template Selection */}
            <div>
              <h3 className={`text-lg font-semibold mb-3 ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                Choose Combination Method
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {templates.map((template) => (
                  <button
                    key={template.id}
                    onClick={() => setSelectedTemplate(template.id)}
                    disabled={isProcessing}
                    className={`p-5 rounded-2xl text-left transition-all duration-200 disabled:opacity-50 border-2 transform hover:scale-[1.02] ${selectedTemplate === template.id
                      ? isDark
                        ? 'border-purple-500 bg-purple-500/20 shadow-lg shadow-purple-500/10'
                        : 'border-purple-500 bg-purple-50 shadow-lg shadow-purple-500/10'
                      : isDark
                        ? 'border-slate-700/50 bg-slate-800/30 hover:border-slate-600 hover:bg-slate-800/50'
                        : 'border-slate-300/60 bg-white hover:border-slate-300 hover:bg-slate-50'
                      }`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-2xl">{template.icon}</span>
                      <span className={`font-semibold ${isDark ? 'text-white' : 'text-slate-900'
                        }`}>
                        {template.name}
                      </span>
                    </div>
                    <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'
                      }`}>
                      {template.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Prompt Option */}
            <div>
              <button
                onClick={() => setSelectedTemplate('custom')}
                disabled={isProcessing}
                className={`w-full p-5 rounded-2xl text-left transition-all duration-200 disabled:opacity-50 border-2 transform hover:scale-[1.01] ${selectedTemplate === 'custom'
                  ? isDark
                    ? 'border-purple-500 bg-purple-500/20 shadow-lg shadow-purple-500/10'
                    : 'border-purple-500 bg-purple-50 shadow-lg shadow-purple-500/10'
                  : isDark
                    ? 'border-slate-700/50 bg-slate-800/30 hover:border-slate-600 hover:bg-slate-800/50'
                    : 'border-slate-300/60 bg-white hover:border-slate-300 hover:bg-slate-50'
                  }`}
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-2xl">✍️</span>
                  <span className={`font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    Custom Instructions
                  </span>
                </div>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  Write your own detailed instructions for combining the images
                </p>
              </button>

              {selectedTemplate === 'custom' && (
                <div className="mt-4">
                  <textarea
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    placeholder="Describe in detail how you want to combine these two images..."
                    rows={4}
                    className={`w-full px-4 py-3 rounded-xl resize-none transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-purple-500/50 ${isDark
                      ? 'bg-slate-900/50 border border-slate-700/50 text-white placeholder-slate-600 focus:bg-slate-900'
                      : 'bg-white border border-slate-300 text-slate-900 placeholder-slate-400 focus:bg-white'
                      }`}
                    disabled={isProcessing}
                  />
                  <div className={`mt-2 text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                    {customPrompt.length} / 1000 characters
                  </div>
                </div>
              )}
            </div>

            {/* Preview Prompt */}
            <div className={`rounded-xl p-5 ${isDark ? 'bg-indigo-500/10 border border-indigo-500/20' : 'bg-indigo-50 border border-indigo-200/60'
              }`}>
              <h4 className={`text-sm font-bold mb-2 ${isDark ? 'text-indigo-300' : 'text-indigo-700'}`}>
                📝 Prompt Preview:
              </h4>
              <p className={`text-sm ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                {currentPrompt || 'No prompt selected'}
              </p>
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
              disabled={isProcessing || !currentPrompt.trim()}
              className="px-8 py-3 text-sm font-bold text-white bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-all duration-300 shadow-lg hover:shadow-purple-500/25 transform hover:scale-[1.02] flex items-center gap-2"
            >
              {isProcessing ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <MergeIcon className="w-4 h-4" />
                  Generate Multi-Input Variation
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
