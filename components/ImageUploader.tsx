import React, { useCallback, useEffect } from 'react';
import { UploadIcon } from './icons';
import { ACCEPT_IMAGE_MIME_TYPES, MAX_IMAGE_BYTES } from '../constants';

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
    <div className="w-full max-w-2xl mx-auto">
      <div className="flex flex-col items-center justify-center bg-black/25 backdrop-blur-lg border border-slate-600/60 rounded-2xl p-12 text-center transition-all duration-300 hover:border-slate-500/80 hover:bg-black/35 hover:shadow-xl hover:shadow-blue-500/10">
        <UploadIcon className="w-16 h-16 text-blue-400 mb-4 drop-shadow-lg" />
        <h2 className="text-2xl font-bold text-slate-100 mb-2">Upload Your Images</h2>
        <p className="text-slate-400 mb-2">Paste an image, drag & drop, or click to select files</p>
        <p className="text-slate-400 text-sm mb-6">Supported formats: JPEG, PNG, GIF, WebP • Max size: 20MB per file</p>
        <label htmlFor="file-upload" className="cursor-pointer bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-semibold px-6 py-3 rounded-lg shadow-lg shadow-blue-500/25 hover:from-blue-700 hover:to-cyan-600 hover:shadow-blue-500/40 transition-all duration-300 transform hover:scale-105">
          Select Images
        </label>
        <input id="file-upload" type="file" className="hidden" accept="image/jpeg,image/jpg,image/png,image/gif,image/webp" onChange={handleFileChange} multiple />
      </div>
    </div>
  );
};


