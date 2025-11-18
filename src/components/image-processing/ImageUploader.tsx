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
        className={`relative backdrop-blur-md border rounded-3xl overflow-hidden transition-all duration-300 ${
          isDragging
            ? isDark
              ? 'bg-gradient-to-br from-indigo-900/40 via-purple-900/30 to-slate-900/40 border-indigo-400/60 shadow-2xl shadow-indigo-500/30 scale-[1.02]'
              : 'bg-gradient-to-br from-indigo-50 via-purple-50 to-white border-indigo-400 shadow-2xl shadow-indigo-400/40 scale-[1.02]'
            : isDark
              ? 'bg-gradient-to-br from-slate-800/80 via-slate-800/60 to-slate-900/80 border-slate-700/50 hover:border-indigo-500/60 hover:shadow-xl hover:shadow-indigo-500/10 shadow-lg'
              : 'bg-gradient-to-br from-white via-slate-50 to-white border-slate-200 hover:border-indigo-300 hover:shadow-xl hover:shadow-indigo-400/20 shadow-lg'
        }`}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        {/* Decorative gradient overlay when dragging */}
        {isDragging && (
          <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-transparent pointer-events-none animate-pulse" />
        )}

        <div className="grid md:grid-cols-[1fr_300px] gap-0 relative">
          {/* Left: Main Upload Area */}
          <div className={`flex flex-col items-center justify-center p-10 text-center ${
            isDark ? 'border-r border-slate-700/40' : 'border-r border-slate-200'
          }`}>
            {/* Icon with gradient background */}
            <div className={`relative w-20 h-20 rounded-2xl flex items-center justify-center mb-6 transition-all duration-300 ${
              isDragging ? 'scale-110 rotate-3' : 'scale-100'
            }`}>
              <div className={`absolute inset-0 rounded-2xl blur-xl ${
                isDark ? 'bg-indigo-500/30' : 'bg-indigo-400/40'
              }`} />
              <div className={`relative w-full h-full rounded-2xl flex items-center justify-center ${
                isDark
                  ? 'bg-gradient-to-br from-indigo-600/30 to-purple-600/30 border border-indigo-500/30'
                  : 'bg-gradient-to-br from-indigo-100 to-purple-100 border border-indigo-200'
              }`}>
                <UploadIcon className={`w-9 h-9 transition-colors ${
                  isDark ? 'text-indigo-300' : 'text-indigo-600'
                }`} />
              </div>
            </div>

            <h2 className={`text-2xl font-bold mb-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {isDragging ? 'Drop your images here' : 'Upload Your Images'}
            </h2>
            <p className={`text-base mb-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              Drag & drop, paste, or click to browse
            </p>
            <p className={`text-sm mb-8 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              JPEG, PNG, GIF, WebP • Max 20MB each
            </p>

            <label htmlFor="file-upload" className={`cursor-pointer inline-flex items-center gap-2.5 font-semibold px-8 py-3.5 rounded-xl transition-all duration-200 transform hover:scale-105 hover:shadow-2xl ${
              isDark
                ? 'bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 hover:from-indigo-500 hover:via-purple-500 hover:to-indigo-500 text-white shadow-lg shadow-indigo-600/50'
                : 'bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 hover:from-indigo-700 hover:via-purple-700 hover:to-indigo-700 text-white shadow-lg shadow-indigo-400/50'
            }`}>
              <UploadIcon className="w-5 h-5" />
              <span>Select Images</span>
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
            <div className={`mt-6 flex items-center gap-2 text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              <kbd className={`px-2.5 py-1.5 rounded-lg border font-mono text-xs font-semibold ${
                isDark
                  ? 'bg-slate-800 border-slate-600 text-slate-300 shadow-sm'
                  : 'bg-white border-slate-300 text-slate-700 shadow-sm'
              }`}>Ctrl</kbd>
              <span className="text-slate-500">+</span>
              <kbd className={`px-2.5 py-1.5 rounded-lg border font-mono text-xs font-semibold ${
                isDark
                  ? 'bg-slate-800 border-slate-600 text-slate-300 shadow-sm'
                  : 'bg-white border-slate-300 text-slate-700 shadow-sm'
              }`}>V</kbd>
              <span>to paste</span>
            </div>
          </div>

          {/* Right: Features - Integrated sidebar */}
          <div className={`flex flex-col justify-center p-8 space-y-5 ${
            isDark
              ? 'bg-gradient-to-br from-slate-900/60 to-slate-900/40'
              : 'bg-gradient-to-br from-slate-50/80 to-white/80'
          }`}>
            <div className="mb-1">
              <h3 className={`text-xs font-bold uppercase tracking-widest ${
                isDark ? 'text-indigo-400' : 'text-indigo-600'
              }`}>
                What You Get
              </h3>
            </div>

            {/* Feature Items */}
            <div className="flex items-start gap-3.5">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm ${
                isDark
                  ? 'bg-gradient-to-br from-emerald-600/20 to-emerald-700/10 border border-emerald-500/20'
                  : 'bg-gradient-to-br from-emerald-100 to-emerald-50 border border-emerald-200'
              }`}>
                <span className="text-xl">⚡</span>
              </div>
              <div>
                <h4 className={`text-sm font-bold mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Fast Analysis
                </h4>
                <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  AI-powered insights in seconds
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm ${
                isDark
                  ? 'bg-gradient-to-br from-blue-600/20 to-blue-700/10 border border-blue-500/20'
                  : 'bg-gradient-to-br from-blue-100 to-blue-50 border border-blue-200'
              }`}>
                <span className="text-xl">🎯</span>
              </div>
              <div>
                <h4 className={`text-sm font-bold mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Smart Feedback
                </h4>
                <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  Professional quality checks
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm ${
                isDark
                  ? 'bg-gradient-to-br from-purple-600/20 to-purple-700/10 border border-purple-500/20'
                  : 'bg-gradient-to-br from-purple-100 to-purple-50 border border-purple-200'
              }`}>
                <span className="text-xl">✨</span>
              </div>
              <div>
                <h4 className={`text-sm font-bold mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Auto Enhance
                </h4>
                <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  One-click improvements
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm ${
                isDark
                  ? 'bg-gradient-to-br from-amber-600/20 to-amber-700/10 border border-amber-500/20'
                  : 'bg-gradient-to-br from-amber-100 to-amber-50 border border-amber-200'
              }`}>
                <span className="text-xl">📋</span>
              </div>
              <div>
                <h4 className={`text-sm font-bold mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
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


