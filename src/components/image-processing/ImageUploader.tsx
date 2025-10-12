import React, { useCallback, useEffect } from 'react';
import { UploadIcon } from '../common/icons';
import { ACCEPT_IMAGE_MIME_TYPES, MAX_IMAGE_BYTES } from '../../constants';

interface ImageUploaderProps {
  onImageUpload: (files: File[]) => void;
  setIsLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({ onImageUpload, setIsLoading, setError }) => {
  const supportedMimeTypes = ACCEPT_IMAGE_MIME_TYPES;

  const validateImageFiles = (files: File[]): { validFiles: File[], errors: string[] } => {
    const validFiles: File[] = [];
    const errors: string[] = [];

    files.forEach(file => {
      if (!file.type.startsWith('image/')) {
        errors.push(`${file.name}: Not an image file`);
        return;
      }

      if (!supportedMimeTypes.includes(file.type.toLowerCase())) {
        errors.push(`${file.name}: Unsupported format (${file.type}). Please use JPEG, PNG, GIF, or WebP.`);
        return;
      }

      if (file.size > MAX_IMAGE_BYTES) {
        errors.push(`${file.name}: File too large (${(file.size / 1024 / 1024).toFixed(1)}MB). Maximum size is ${Math.round(MAX_IMAGE_BYTES / (1024 * 1024))}MB.`);
        return;
      }

      validFiles.push(file);
    });

    return { validFiles, errors };
  };

  const handleFiles = useCallback((files: File[]) => {
    if (files.length > 0) {
      const { validFiles, errors } = validateImageFiles(files);

      if (errors.length > 0) {
        setError(`Upload Issues:\n${errors.join('\n')}`);
      }

      if (validFiles.length === 0) {
        if (errors.length === 0) {
          setError('No valid image files selected. Please use JPEG, PNG, GIF, or WebP formats.');
        }
        return;
      }

      try {
        setIsLoading(true);
        setError(null);
        onImageUpload(validFiles);
      } catch (err) {
        setError('Failed to read image files.');
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    }
  }, [onImageUpload, setIsLoading, setError]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = event.target.files ? Array.from(event.target.files) : [];
    handleFiles(files);
  };

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;

      const files: File[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].kind === 'file' && items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const fileExtension = file.type.split('/')[1] || 'png';
            const renamedFile = new File([file], `pasted-image-${timestamp}.${fileExtension}`, { type: file.type });
            files.push(renamedFile);
          }
        }
      }

      if (files.length > 0) {
        event.preventDefault();
        handleFiles(files);
      }
    };

    document.addEventListener('paste', handlePaste);
    return () => {
      document.removeEventListener('paste', handlePaste);
    };
  }, [handleFiles]);

  return (
    <div className="w-full max-w-3xl mx-auto">
      <div className="relative group">
        {/* Main Upload Area */}
        <div className="flex flex-col items-center justify-center bg-slate-800/30 backdrop-blur-sm border-2 border-dashed border-slate-600/50 rounded-2xl p-16 text-center transition-all duration-300 hover:border-indigo-500/50 hover:bg-slate-800/50 group-hover:shadow-2xl group-hover:shadow-indigo-500/10">
          <div className="w-20 h-20 rounded-full bg-indigo-600/20 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
            <UploadIcon className="w-10 h-10 text-indigo-400 group-hover:text-indigo-300 transition-colors" />
          </div>
          
          <h2 className="text-2xl font-bold text-slate-100 mb-3">Upload Your Images</h2>
          <p className="text-slate-300 mb-2 text-lg">Drag & drop, paste, or click to browse</p>
          <p className="text-slate-500 text-sm mb-8">
            Supported: JPEG, PNG, GIF, WebP • Max 20MB per file
          </p>
          
          <label htmlFor="file-upload" className="cursor-pointer inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-8 py-3 rounded-lg shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105">
            <UploadIcon className="w-5 h-5\" />
            Select Images
          </label>
          <input 
            id="file-upload" 
            type="file" 
            className="hidden" 
            accept="image/jpeg,image/jpg,image/png,image/gif,image/webp" 
            onChange={handleFileChange} 
            multiple 
          />
          
          {/* Keyboard Shortcut Hint */}
          <div className="mt-6 flex items-center gap-2 text-xs text-slate-500">
            <kbd className="px-2 py-1 bg-slate-700/50 rounded border border-slate-600/50 font-mono">Ctrl</kbd>
            <span>+</span>
            <kbd className="px-2 py-1 bg-slate-700/50 rounded border border-slate-600/50 font-mono">V</kbd>
            <span>to paste from clipboard</span>
          </div>
        </div>
        
        {/* Features Grid */}
        <div className="grid grid-cols-3 gap-4 mt-8\">
          <div className="bg-slate-800/30 border border-slate-700/50 rounded-lg p-4 text-center">
            <div className="text-2xl mb-2\">⚡</div>
            <h3 className="text-sm font-semibold text-slate-200 mb-1">Fast Analysis</h3>
            <p className="text-xs text-slate-400\">AI-powered in seconds</p>
          </div>
          <div className="bg-slate-800/30 border border-slate-700/50 rounded-lg p-4 text-center">
            <div className="text-2xl mb-2\">🎯</div>
            <h3 className="text-sm font-semibold text-slate-200 mb-1">Smart Feedback</h3>
            <p className="text-xs text-slate-400\">Professional insights</p>
          </div>
          <div className="bg-slate-800/30 border border-slate-700/50 rounded-lg p-4 text-center">
            <div className="text-2xl mb-2\">✨</div>
            <h3 className="text-sm font-semibold text-slate-200 mb-1">Auto Enhance</h3>
            <p className="text-xs text-slate-400\">One-click improvements</p>
          </div>
        </div>
      </div>
    </div>
  );
};


