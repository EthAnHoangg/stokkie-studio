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
  onConfirm: (prompt: string, templateType?: 'blend' | 'style-transfer' | 'combine') => void;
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

  if (!isOpen || images.length !== 2) return null;

  const image1Url = `data:${images[0].mimeType};base64,${images[0].imageData}`;
  const image2Url = `data:${images[1].mimeType};base64,${images[1].imageData}`;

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
    onConfirm(finalPrompt, templateType);
  };

  const currentPrompt = selectedTemplate === 'custom'
    ? customPrompt
    : templates.find(t => t.id === selectedTemplate)?.prompt || '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className={`border rounded-2xl shadow-2xl max-w-6xl w-full mx-4 overflow-hidden max-h-[90vh] flex flex-col ${
        isDark
          ? 'bg-gradient-to-br from-slate-800 to-slate-900 border-slate-700'
          : 'bg-gradient-to-br from-white to-slate-50 border-slate-300'
      }`}>
        {/* Header */}
        <div className={`p-6 border-b ${isDark ? 'border-slate-700' : 'border-slate-300'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                isDark ? 'bg-purple-600/20' : 'bg-purple-100'
              }`}>
                <MergeIcon className={`w-5 h-5 ${isDark ? 'text-purple-400' : 'text-purple-600'}`} />
              </div>
              <div>
                <h3 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Multi-Input Variation
                </h3>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  Combine 2 images using AI
                </p>
              </div>
            </div>
            <button
              onClick={onCancel}
              disabled={isProcessing}
              className={`transition-colors disabled:opacity-50 ${
                isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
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
              <h3 className={`text-lg font-semibold mb-4 ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                Source Images
              </h3>
              <div className="grid grid-cols-2 gap-4">
                {/* Image 1 */}
                <div className="space-y-2">
                  <div className={`text-sm font-medium px-3 py-1 rounded-full inline-block ${
                    isDark ? 'bg-indigo-500/20 text-indigo-300' : 'bg-indigo-100 text-indigo-700'
                  }`}>
                    Image 1
                  </div>
                  <div className={`relative rounded-lg overflow-hidden border-2 ${
                    isDark ? 'border-slate-700/50' : 'border-slate-300'
                  }`}>
                    <img src={image1Url} alt="Source 1" className="w-full aspect-video object-cover" />
                  </div>
                </div>

                {/* Image 2 */}
                <div className="space-y-2">
                  <div className={`text-sm font-medium px-3 py-1 rounded-full inline-block ${
                    isDark ? 'bg-purple-500/20 text-purple-300' : 'bg-purple-100 text-purple-700'
                  }`}>
                    Image 2
                  </div>
                  <div className={`relative rounded-lg overflow-hidden border-2 ${
                    isDark ? 'border-slate-700/50' : 'border-slate-300'
                  }`}>
                    <img src={image2Url} alt="Source 2" className="w-full aspect-video object-cover" />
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
                    className={`p-4 rounded-lg text-left transition-all disabled:opacity-50 border-2 ${
                      selectedTemplate === template.id
                        ? isDark
                          ? 'border-purple-500 bg-purple-500/20'
                          : 'border-purple-500 bg-purple-50'
                        : isDark
                          ? 'border-slate-700/50 bg-slate-800/30 hover:border-slate-600'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-2xl">{template.icon}</span>
                      <span className={`font-semibold ${
                        isDark ? 'text-white' : 'text-slate-900'
                      }`}>
                        {template.name}
                      </span>
                    </div>
                    <p className={`text-sm ${
                      isDark ? 'text-slate-400' : 'text-slate-600'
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
                className={`w-full p-4 rounded-lg text-left transition-all disabled:opacity-50 border-2 ${
                  selectedTemplate === 'custom'
                    ? isDark
                      ? 'border-purple-500 bg-purple-500/20'
                      : 'border-purple-500 bg-purple-50'
                    : isDark
                      ? 'border-slate-700/50 bg-slate-800/30 hover:border-slate-600'
                      : 'border-slate-200 bg-white hover:border-slate-300'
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
                    className={`w-full px-4 py-3 rounded-lg resize-none transition-all focus:outline-none focus:ring-2 focus:ring-purple-500/50 ${
                      isDark
                        ? 'bg-slate-900/50 border border-slate-700/50 text-slate-200 placeholder-slate-500 focus:border-purple-500/50'
                        : 'bg-white border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-purple-500'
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
            <div className={`rounded-lg p-4 ${
              isDark ? 'bg-blue-500/10 border border-blue-500/30' : 'bg-blue-50 border border-blue-200'
            }`}>
              <h4 className={`text-sm font-semibold mb-2 ${isDark ? 'text-blue-300' : 'text-blue-700'}`}>
                📝 Prompt Preview:
              </h4>
              <p className={`text-sm ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                {currentPrompt || 'No prompt selected'}
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className={`p-6 border-t ${
          isDark ? 'border-slate-700 bg-slate-900/50' : 'border-slate-300 bg-slate-50'
        }`}>
          <div className="flex justify-end gap-3">
            <button
              onClick={onCancel}
              disabled={isProcessing}
              className={`px-6 py-2.5 text-sm font-medium rounded-lg transition-colors disabled:opacity-50 ${
                isDark
                  ? 'text-slate-300 bg-slate-700 hover:bg-slate-600'
                  : 'text-slate-700 bg-slate-200 hover:bg-slate-300'
              }`}
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              disabled={isProcessing || !currentPrompt.trim()}
              className="px-6 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-all shadow-lg flex items-center gap-2"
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
