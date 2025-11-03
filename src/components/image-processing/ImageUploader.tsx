import React, { useCallback, useEffect, useState } from 'react';
import { UploadIcon } from '../common/icons';
import { ACCEPT_IMAGE_MIME_TYPES, MAX_IMAGE_BYTES } from '../../constants';
import { useTheme } from '../../contexts/ThemeContext';

interface ImageUploaderProps {
  onImageUpload: (files: File[]) => void;
  setIsLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({ onImageUpload, setIsLoading, setError }) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const supportedMimeTypes = ACCEPT_IMAGE_MIME_TYPES;
  const [isDragging, setIsDragging] = useState(false);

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

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    // Only set to false if we're leaving the drop zone entirely
    if (e.currentTarget === e.target) {
      setIsDragging(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = Array.from(e.dataTransfer.files);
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
    <div className="w-full max-w-5xl mx-auto">
      {/* Unified Card - Upload + Features in one cohesive design */}
      <div
        className={`relative backdrop-blur-sm border-2 border-dashed rounded-3xl overflow-hidden transition-all duration-300 shadow-xl ${
          isDragging
            ? isDark
              ? 'bg-indigo-500/20 border-indigo-500 shadow-2xl shadow-indigo-500/20 scale-[1.01]'
              : 'bg-indigo-50 border-indigo-500 shadow-2xl shadow-indigo-500/30 scale-[1.01]'
            : isDark
              ? 'bg-slate-800/40 border-slate-600/50 hover:border-indigo-500/50 hover:bg-slate-800/60 hover:shadow-indigo-500/10'
              : 'bg-white/60 border-slate-300 hover:border-indigo-400 hover:bg-white/80 hover:shadow-indigo-500/20'
        }`}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        <div className="grid md:grid-cols-[1fr_300px] gap-0">
          {/* Left: Main Upload Area - More compact */}
          <div className="flex flex-col items-center justify-center p-10 text-center border-r border-slate-700/30">
            <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-5 transition-transform duration-300 ${isDark ? 'bg-indigo-600/20' : 'bg-indigo-100'} ${isDragging ? 'scale-125' : 'scale-100'}`}>
              <UploadIcon className={`w-8 h-8 transition-colors ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} />
            </div>

            <h2 className={`text-xl font-bold mb-2 ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
              {isDragging ? 'Drop your images here' : 'Upload Your Images'}
            </h2>
            <p className={`mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              Drag & drop, paste, or click to browse
            </p>
            <p className={`text-xs mb-6 ${isDark ? 'text-slate-500' : 'text-slate-600'}`}>
              JPEG, PNG, GIF, WebP • Max 20MB each
            </p>

            <label htmlFor="file-upload" className="cursor-pointer inline-flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-semibold px-6 py-2.5 rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105">
              <UploadIcon className="w-5 h-5" />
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
            <div className={`mt-5 flex items-center gap-2 text-xs ${isDark ? 'text-slate-500' : 'text-slate-600'}`}>
              <kbd className={`px-2 py-1 rounded border font-mono ${isDark ? 'bg-slate-700/50 border-slate-600/50' : 'bg-slate-100 border-slate-300'}`}>Ctrl</kbd>
              <span>+</span>
              <kbd className={`px-2 py-1 rounded border font-mono ${isDark ? 'bg-slate-700/50 border-slate-600/50' : 'bg-slate-100 border-slate-300'}`}>V</kbd>
              <span>to paste</span>
            </div>
          </div>

          {/* Right: Features - Integrated sidebar */}
          <div className={`flex flex-col justify-center p-6 space-y-4 ${isDark ? 'bg-slate-900/40' : 'bg-slate-50/80'}`}>
            <div className="mb-2">
              <h3 className={`text-sm font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                What You Get
              </h3>
            </div>

            <div className="flex items-start gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${isDark ? 'bg-emerald-500/20' : 'bg-emerald-100'}`}>
                <span className="text-xl">⚡</span>
              </div>
              <div>
                <h4 className={`text-sm font-semibold mb-0.5 ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>
                  Fast Analysis
                </h4>
                <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  AI-powered insights in seconds
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${isDark ? 'bg-blue-500/20' : 'bg-blue-100'}`}>
                <span className="text-xl">🎯</span>
              </div>
              <div>
                <h4 className={`text-sm font-semibold mb-0.5 ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>
                  Smart Feedback
                </h4>
                <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  Professional quality checks
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${isDark ? 'bg-purple-500/20' : 'bg-purple-100'}`}>
                <span className="text-xl">✨</span>
              </div>
              <div>
                <h4 className={`text-sm font-semibold mb-0.5 ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>
                  Auto Enhance
                </h4>
                <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  One-click improvements
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${isDark ? 'bg-amber-500/20' : 'bg-amber-100'}`}>
                <span className="text-xl">📋</span>
              </div>
              <div>
                <h4 className={`text-sm font-semibold mb-0.5 ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>
                  SEO Metadata
                </h4>
                <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  Optimized titles & keywords
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};


