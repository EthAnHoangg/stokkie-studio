import React, { useRef, useState } from 'react';
import { InpaintingCanvas, InpaintingCanvasHandles } from '../../image-processing/InpaintingCanvas';
import { PaintBrushIcon } from '../../common/icons';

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
      <div className="bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700 rounded-2xl shadow-2xl max-w-4xl w-full mx-4 overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-slate-700">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-green-600 flex items-center justify-center">
                <PaintBrushIcon className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-white">Inpaint Image</h3>
                <p className="text-sm text-slate-400">Paint over the area you want to modify</p>
              </div>
            </div>
            <button
              onClick={onCancel}
              disabled={isProcessing}
              className="text-slate-400 hover:text-white transition-colors disabled:opacity-50"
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
              <label className="block text-sm font-medium text-slate-300 mb-3">
                Draw Mask (paint over area to inpaint)
              </label>
              <div className="bg-slate-900/50 rounded-xl p-4 border border-slate-700">
                <InpaintingCanvas
                  ref={inpaintingCanvasRef}
                  imageUrl={imageUrl}
                  brushSize={brushSize}
                />
              </div>
            </div>

            {/* Brush Size */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-3">
                Brush Size: {brushSize}px
              </label>
              <div className="flex items-center gap-4">
                <input
                  type="range"
                  min="10"
                  max="100"
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="flex-1 h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer"
                  disabled={isProcessing}
                />
                <button
                  onClick={handleClearMask}
                  disabled={isProcessing}
                  className="px-4 py-2 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors"
                >
                  Clear Mask
                </button>
              </div>
            </div>

            {/* Instruction */}
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">
                What should be generated in the masked area?
              </label>
              <textarea
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="Example: A beautiful sunset, A person smiling, Remove the object, etc..."
                className="w-full h-24 px-4 py-3 bg-slate-800/80 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent resize-none"
                disabled={isProcessing}
              />
            </div>

            {/* Instructions */}
            <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4">
              <h4 className="text-sm font-semibold text-blue-300 mb-2">💡 How to use:</h4>
              <ul className="text-sm text-slate-300 space-y-1">
                <li>1. Paint over the area you want to modify using your mouse or touch</li>
                <li>2. Adjust brush size if needed</li>
                <li>3. Describe what should appear in the masked area</li>
                <li>4. Click "Generate Inpaint" to create the result</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-slate-700 bg-slate-900/50">
          <div className="flex justify-end gap-3">
            <button
              onClick={onCancel}
              disabled={isProcessing}
              className="px-6 py-2.5 text-sm font-medium text-slate-300 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 rounded-lg transition-colors"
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

