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
  existingInstruction?: string;
}

export const InpaintingModal: React.FC<InpaintingModalProps> = ({
  isOpen,
  imageData,
  mimeType,
  onConfirm,
  onCancel,
  existingInstruction
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const inpaintingCanvasRef = useRef<InpaintingCanvasHandles>(null);
  const [brushSize, setBrushSize] = useState(40);
  const [instruction, setInstruction] = useState(existingInstruction || '');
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xl transition-all duration-300">
      <div className={`border rounded-3xl shadow-2xl shadow-indigo-500/10 max-w-4xl w-full mx-4 overflow-hidden max-h-[90vh] flex flex-col transition-all duration-300 ${isDark
        ? 'bg-[#0B0F19]/90 border-indigo-500/20 backdrop-blur-md'
        : 'bg-white/95 border-indigo-200/50 backdrop-blur-md'
        } bg-gradient-to-b from-indigo-500/5 to-transparent`}>
        {/* Header */}
        <div className={`p-6 border-b ${isDark ? 'border-indigo-500/10' : 'border-indigo-100/50'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isDark ? 'bg-green-500/10' : 'bg-green-50'}`}>
                <PaintBrushIcon className="w-6 h-6 text-green-500" />
              </div>
              <div>
                <h3 className={`text-2xl font-display font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Inpaint Image
                </h3>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Paint over the area you want to modify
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
            {/* Canvas */}
            <div>
              <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${isDark ? 'text-slate-400' : 'text-slate-500'
                }`}>
                Draw Mask (paint over area to inpaint)
              </label>
              <div className={`rounded-2xl p-4 border ${isDark ? 'bg-slate-900/50 border-slate-700/50' : 'bg-white/50 border-slate-300'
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
              <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${isDark ? 'text-slate-400' : 'text-slate-500'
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
                  className={`flex-1 h-2 rounded-lg appearance-none cursor-pointer ${isDark ? 'bg-slate-700' : 'bg-slate-400/50'
                    }`}
                  disabled={isProcessing}
                />
                <button
                  onClick={handleClearMask}
                  disabled={isProcessing}
                  className={`px-4 py-2 disabled:opacity-50 text-sm font-bold rounded-xl transition-all duration-200 ${isDark
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900'
                    }`}
                >
                  Clear Mask
                </button>
              </div>
            </div>

            {/* Instruction */}
            <div>
              <label className={`block text-xs font-bold uppercase tracking-wider mb-2 ${isDark ? 'text-slate-400' : 'text-slate-500'
                }`}>
                What should be generated in the masked area?
              </label>
              <textarea
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="Example: A beautiful sunset, A person smiling, Remove the object, etc..."
                className={`w-full h-24 px-4 py-3 border rounded-2xl resize-none focus:outline-none focus:ring-2 focus:ring-green-500/50 transition-all duration-200 ${isDark
                  ? 'bg-slate-900/50 border-slate-700/50 text-white placeholder-slate-600 focus:bg-slate-900'
                  : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:bg-white'
                  }`}
                disabled={isProcessing}
              />
            </div>

            {/* Instructions */}
            <div className={`rounded-xl p-5 ${isDark
              ? 'bg-green-500/10 border border-green-500/20'
              : 'bg-green-50 border border-green-200/60'
              }`}>
              <h4 className={`text-sm font-bold mb-2 ${isDark ? 'text-green-300' : 'text-green-700'
                }`}>
                💡 How to use:
              </h4>
              <ul className={`text-sm space-y-2 ${isDark ? 'text-green-200' : 'text-green-800'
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
              disabled={isProcessing}
              className="px-8 py-3 text-sm font-bold text-white bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-all duration-300 shadow-lg hover:shadow-green-500/25 transform hover:scale-[1.02] flex items-center gap-2"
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

