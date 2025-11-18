import React, { useRef, useState } from 'react';
import { InpaintingCanvas, InpaintingCanvasHandles } from '../../image-processing/InpaintingCanvas';
import { PaintBrushIcon } from '../../common/icons';
import { useTheme } from '../../../contexts/ThemeContext';

interface InpaintingModalProps {
  isOpen: boolean;
  imageData: string;
  mimeType: string;
  onConfirm: (maskBase64: string, instruction: string) => void;
  onCancel: () => void;
}

export const InpaintingModal: React.FC<InpaintingModalProps> = ({
  isOpen,
  imageData,
  mimeType,
  onConfirm,
  onCancel
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const inpaintingCanvasRef = useRef<InpaintingCanvasHandles>(null);
  const [brushSize, setBrushSize] = useState(40);
  const [instruction, setInstruction] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const imageUrl = `data:${mimeType};base64,${imageData}`;

  const handleConfirm = () => {
    const maskBase64 = inpaintingCanvasRef.current?.getMaskAsBase64();
    
    if (!maskBase64) {
      alert('Please draw a mask on the area you want to inpaint');
      return;
    }

    if (!instruction.trim()) {
      alert('Please provide instructions for what to generate in the masked area');
      return;
    }

    setIsProcessing(true);
    onConfirm(maskBase64, instruction.trim());
  };

  const handleClearMask = () => {
    inpaintingCanvasRef.current?.clearMask();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className={`border rounded-2xl shadow-2xl max-w-4xl w-full mx-4 overflow-hidden max-h-[90vh] flex flex-col ${
        isDark
          ? 'bg-gradient-to-br from-slate-800 to-slate-900 border-slate-700'
          : 'bg-gradient-to-br from-white to-slate-50 border-slate-300'
      }`}>
        {/* Header */}
        <div className={`p-6 border-b ${isDark ? 'border-slate-700' : 'border-slate-300'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-green-600 flex items-center justify-center">
                <PaintBrushIcon className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Inpaint Image
                </h3>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  Paint over the area you want to modify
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
            {/* Canvas */}
            <div>
              <label className={`block text-sm font-medium mb-3 ${
                isDark ? 'text-slate-300' : 'text-slate-700'
              }`}>
                Draw Mask (paint over area to inpaint)
              </label>
              <div className={`rounded-xl p-4 border ${
                isDark ? 'bg-slate-900/50 border-slate-700' : 'bg-slate-100/50 border-slate-300'
              }`}>
                <InpaintingCanvas
                  ref={inpaintingCanvasRef}
                  imageUrl={imageUrl}
                  brushSize={brushSize}
                />
              </div>
            </div>

            {/* Brush Size */}
            <div>
              <label className={`block text-sm font-medium mb-3 ${
                isDark ? 'text-slate-300' : 'text-slate-700'
              }`}>
                Brush Size: {brushSize}px
              </label>
              <div className="flex items-center gap-4">
                <input
                  type="range"
                  min="10"
                  max="100"
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className={`flex-1 h-2 rounded-lg appearance-none cursor-pointer ${
                    isDark ? 'bg-slate-700' : 'bg-slate-300'
                  }`}
                  disabled={isProcessing}
                />
                <button
                  onClick={handleClearMask}
                  disabled={isProcessing}
                  className={`px-4 py-2 disabled:opacity-50 text-sm font-medium rounded-lg transition-colors ${
                    isDark
                      ? 'bg-slate-700 hover:bg-slate-600 text-white'
                      : 'bg-slate-200 hover:bg-slate-300 text-slate-900'
                  }`}
                >
                  Clear Mask
                </button>
              </div>
            </div>

            {/* Instruction */}
            <div>
              <label className={`block text-sm font-medium mb-2 ${
                isDark ? 'text-slate-300' : 'text-slate-700'
              }`}>
                What should be generated in the masked area?
              </label>
              <textarea
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="Example: A beautiful sunset, A person smiling, Remove the object, etc..."
                className={`w-full h-24 px-4 py-3 border rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent ${
                  isDark
                    ? 'bg-slate-800/80 border-slate-700 text-white placeholder-slate-500'
                    : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
                }`}
                disabled={isProcessing}
              />
            </div>

            {/* Instructions */}
            <div className={`rounded-lg p-4 border ${
              isDark
                ? 'bg-blue-500/10 border-blue-500/30'
                : 'bg-blue-50 border-blue-200'
            }`}>
              <h4 className={`text-sm font-semibold mb-2 ${
                isDark ? 'text-blue-300' : 'text-blue-700'
              }`}>
                💡 How to use:
              </h4>
              <ul className={`text-sm space-y-1 ${
                isDark ? 'text-slate-300' : 'text-slate-700'
              }`}>
                <li>1. Paint over the area you want to modify using your mouse or touch</li>
                <li>2. Adjust brush size if needed</li>
                <li>3. Describe what should appear in the masked area</li>
                <li>4. Click "Generate Inpaint" to create the result</li>
              </ul>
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
              className={`px-6 py-2.5 text-sm font-medium disabled:opacity-50 rounded-lg transition-colors ${
                isDark
                  ? 'text-slate-300 bg-slate-700 hover:bg-slate-600'
                  : 'text-slate-700 bg-slate-200 hover:bg-slate-300'
              }`}
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              disabled={isProcessing}
              className="px-6 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-all shadow-lg flex items-center gap-2"
            >
              {isProcessing ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <PaintBrushIcon className="w-4 h-4" />
                  Generate Inpaint
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

