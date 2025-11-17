import React, { useState, useRef, useEffect } from 'react';
import type { BatchImage } from '../../types';
import { PhotoIcon, CheckIcon, WarningIcon, SparklesIcon, ResetIcon, AnalyzeLogoIcon } from '../common/icons';

interface CompactGalleryHeaderProps {
  batch: BatchImage[];
  selectedImageId: string | null;
  isDark: boolean;
  anyActionInProgress: boolean;
  isProcessingBatch: boolean;
  batchProgress: { current: number; total: number };
  globalLoadingMessage: string;
  onImageSelect: (id: string) => void;
  onImageRemove: (id: string) => void;
  onAddMore: (files: FileList | null) => void;
  onAnalyzeRemaining: () => void;
  onAnalyzeRemainingMetadataOnly: () => void;
  onReset: () => void;
}

export const CompactGalleryHeader: React.FC<CompactGalleryHeaderProps> = ({
  batch,
  selectedImageId,
  isDark,
  anyActionInProgress,
  isProcessingBatch,
  batchProgress,
  globalLoadingMessage,
  onImageSelect,
  onImageRemove,
  onAddMore,
  onAnalyzeRemaining,
  onAnalyzeRemainingMetadataOnly,
  onReset
}) => {
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const [isAnalyzeDropdownOpen, setIsAnalyzeDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const analyzeDropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsGalleryOpen(false);
      }
      if (analyzeDropdownRef.current && !analyzeDropdownRef.current.contains(event.target as Node)) {
        setIsAnalyzeDropdownOpen(false);
      }
    };

    if (isGalleryOpen || isAnalyzeDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isGalleryOpen, isAnalyzeDropdownOpen]);

  // Calculate stats
  const totalImages = batch.length;
  const analyzedCount = batch.filter(img => img.status === 'complete').length;
  const processingCount = batch.filter(img => img.status === 'processing').length;
  const errorCount = batch.filter(img => img.status === 'error').length;
  const pendingCount = batch.filter(img => img.status === 'idle').length;

  const selectedImage = batch.find(img => img.id === selectedImageId);

  return (
    <div className="relative space-y-4">
        {/* Gallery Dropdown Button */}
        <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setIsGalleryOpen(!isGalleryOpen)}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-150 border ${
                isGalleryOpen
                  ? isDark
                    ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-300'
                    : 'bg-indigo-50 border-indigo-300 text-indigo-700'
                  : isDark
                    ? 'bg-slate-800/50 border-slate-700 text-slate-300 hover:bg-slate-700/50'
                    : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <PhotoIcon className="w-5 h-5" />
              <div className="text-left">
                <div className="font-semibold text-sm">
                  {totalImages} {totalImages === 1 ? 'Image' : 'Images'}
                </div>
                <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {analyzedCount} analyzed
                  {processingCount > 0 && `, ${processingCount} processing`}
                  {errorCount > 0 && `, ${errorCount} errors`}
                </div>
              </div>
              <svg
                className={`w-4 h-4 transition-transform ${isGalleryOpen ? 'rotate-180' : ''}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {/* Dropdown Gallery - Responsive width for 2-column layout */}
            {isGalleryOpen && (
              <div className={`absolute top-full left-0 right-0 mt-2 rounded-2xl border shadow-2xl z-[100] ${isDark ? 'bg-slate-900/95 backdrop-blur-xl border-slate-700' : 'bg-white/95 backdrop-blur-xl border-slate-200'}`}>
                <div className="p-4">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className={`font-semibold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                      Image Gallery
                    </h3>
                    <button
                      onClick={() => setIsGalleryOpen(false)}
                      className={`p-2 rounded-lg transition-colors ${isDark ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-600'}`}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 max-h-[400px] overflow-y-auto p-1 -m-1">
                    {batch.map(image => {
                      const commercialScore = image.feedback?.match(/Commercial Potential:\s*(\d+)\/5/i)?.[1];
                      const isSelected = image.id === selectedImageId;

                      return (
                        <div
                          key={image.id}
                          className={`relative aspect-square rounded-lg overflow-hidden cursor-pointer transition-all group ${
                            isSelected
                              ? 'ring-2 ring-indigo-500 shadow-lg shadow-indigo-500/25'
                              : isDark
                                ? 'ring-1 ring-slate-700 hover:ring-slate-600'
                                : 'ring-1 ring-slate-300 hover:ring-slate-400'
                          }`}
                          onClick={() => {
                            onImageSelect(image.id);
                            setIsGalleryOpen(false);
                          }}
                        >
                          <img
                            src={`data:${image.file.mimeType};base64,${image.file.base64}`}
                            alt={image.file.file.name}
                            className="w-full h-full object-cover"
                          />

                          {/* Status Badge */}
                          {image.status === 'processing' && (
                            <div className={`absolute inset-0 backdrop-blur-sm flex items-center justify-center ${isDark ? 'bg-slate-900/80' : 'bg-white/80'}`}>
                              <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                            </div>
                          )}

                          {image.status === 'complete' && commercialScore && (
                            <div className={`absolute top-2 right-2 w-8 h-8 rounded-lg shadow-lg flex flex-col items-center justify-center backdrop-blur-sm ${
                              parseInt(commercialScore) >= 4 ? 'bg-emerald-500' :
                              parseInt(commercialScore) >= 3 ? 'bg-indigo-500' :
                              'bg-amber-500'
                            }`}>
                              <span className="text-white text-[10px] font-bold">{commercialScore}</span>
                              <span className="text-white text-[7px] opacity-80">/5</span>
                            </div>
                          )}

                          {image.status === 'complete' && !commercialScore && (
                            <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-emerald-500 shadow-lg flex items-center justify-center">
                              <CheckIcon className="w-3 h-3 text-white" />
                            </div>
                          )}

                          {image.status === 'error' && (
                            <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-red-500 shadow-lg flex items-center justify-center">
                              <WarningIcon className="w-3 h-3 text-white" />
                            </div>
                          )}

                          {/* Remove Button - z-20 ensures it appears above gradient overlays */}
                          {/* Always visible on mobile/tablet, hover-only on desktop */}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onImageRemove(image.id);
                            }}
                            className={`absolute top-2 left-2 w-6 h-6 rounded-lg flex items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-all backdrop-blur-sm z-20 ${isDark ? 'bg-red-500/90 hover:bg-red-600' : 'bg-red-500 hover:bg-red-600'} text-white shadow-lg`}
                            title="Remove image"
                          >
                            ×
                          </button>

                          {/* Filename Overlay */}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2">
                            <p className="text-xs text-white font-medium truncate w-full" title={image.file.file.name}>
                              {image.file.file.name}
                            </p>
                          </div>
                        </div>
                      );
                    })}

                    {/* Add More Button */}
                    <div className={`relative aspect-square rounded-lg border-2 border-dashed transition-all group hover:shadow-lg ${isDark ? 'border-slate-700 hover:border-indigo-500 hover:bg-indigo-500/5' : 'border-slate-300 hover:border-indigo-500 hover:bg-indigo-50'}`}>
                      <label htmlFor="compact-add-more" className="w-full h-full flex flex-col items-center justify-center cursor-pointer p-2 text-center gap-1">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${isDark ? 'bg-slate-800 group-hover:bg-indigo-500/20' : 'bg-slate-100 group-hover:bg-indigo-100'}`}>
                          <svg className={`w-5 h-5 group-hover:text-indigo-500 transition-colors ${isDark ? 'text-slate-500' : 'text-slate-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                          </svg>
                        </div>
                        <span className={`text-xs group-hover:text-indigo-500 transition-colors font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          Add More
                        </span>
                      </label>
                      <input
                        id="compact-add-more"
                        type="file"
                        className="hidden"
                        accept="image/*"
                        multiple
                        onChange={(e) => onAddMore(e.target.files)}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons - Full width on mobile, side by side on larger screens */}
          <div className="flex items-center gap-2">
            {/* Split Button: Analyze Remaining */}
            <div className="relative flex-1" ref={analyzeDropdownRef}>
              <div className="flex">
                {/* Main Action Button */}
                <button
                  onClick={onAnalyzeRemaining}
                  disabled={anyActionInProgress || batch.every(img => img.status !== 'idle')}
                  className="group flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 active:scale-[0.98] text-white font-semibold px-5 py-2.5 rounded-l-xl shadow-md hover:shadow-lg transition-all duration-150 disabled:bg-slate-400 disabled:cursor-not-allowed disabled:text-slate-600 flex-1"
                >
                  <AnalyzeLogoIcon className="w-4 h-4 group-hover:rotate-12 transition-transform" />
                  <span>Analyze Remaining</span>
                  {pendingCount > 0 && (
                    <span className="ml-1 px-2 py-0.5 bg-white/20 rounded-full text-xs font-bold">
                      {pendingCount}
                    </span>
                  )}
                </button>

                {/* Dropdown Toggle Button */}
                <button
                  onClick={() => setIsAnalyzeDropdownOpen(!isAnalyzeDropdownOpen)}
                  disabled={anyActionInProgress || batch.every(img => img.status !== 'idle')}
                  className="bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-semibold px-3 py-2.5 rounded-r-xl shadow-md hover:shadow-lg transition-all duration-150 disabled:bg-slate-400 disabled:cursor-not-allowed border-l border-indigo-500/30"
                >
                  <svg
                    className={`w-4 h-4 transition-transform ${isAnalyzeDropdownOpen ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
              </div>

              {/* Dropdown Menu */}
              {isAnalyzeDropdownOpen && (
                <div className={`absolute top-full left-0 right-0 mt-2 rounded-xl border shadow-xl z-50 overflow-hidden ${
                  isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'
                }`}>
                  <button
                    onClick={() => {
                      onAnalyzeRemaining();
                      setIsAnalyzeDropdownOpen(false);
                    }}
                    disabled={anyActionInProgress || batch.every(img => img.status !== 'idle')}
                    className={`w-full flex items-center gap-3 px-4 py-3 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                      isDark
                        ? 'hover:bg-slate-800 text-slate-200'
                        : 'hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                      isDark ? 'bg-indigo-500/10' : 'bg-indigo-50'
                    }`}>
                      <AnalyzeLogoIcon className={`w-4 h-4 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} />
                    </div>
                    <div className="flex-1 text-left">
                      <div className="font-semibold text-sm">Full Analysis</div>
                      <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        Feedback, metadata, editorial & suggestions
                      </div>
                    </div>
                    <div className={`px-2 py-1 rounded-full text-xs font-medium ${
                      isDark
                        ? 'bg-emerald-500/10 text-emerald-400'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}>
                      Recommended
                    </div>
                  </button>

                  <div className={`h-px ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`}></div>

                  <button
                    onClick={() => {
                      onAnalyzeRemainingMetadataOnly();
                      setIsAnalyzeDropdownOpen(false);
                    }}
                    disabled={anyActionInProgress || batch.every(img => img.status !== 'idle')}
                    className={`w-full flex items-center gap-3 px-4 py-3 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                      isDark
                        ? 'hover:bg-slate-800 text-slate-200'
                        : 'hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                      isDark ? 'bg-indigo-500/10' : 'bg-indigo-50'
                    }`}>
                      <svg className={`w-4 h-4 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                    </div>
                    <div className="flex-1 text-left">
                      <div className="font-semibold text-sm">Quick Metadata Only</div>
                      <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        Just title, description & keywords
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={onReset}
              disabled={anyActionInProgress}
              title="Start Over"
              className={`group flex items-center justify-center gap-2 font-semibold px-4 sm:px-5 py-2.5 rounded-xl transition-all duration-150 border shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed ${isDark ? 'bg-slate-800/50 text-slate-300 hover:bg-slate-700 active:bg-slate-600 border-slate-700' : 'bg-white text-slate-700 hover:bg-slate-50 active:bg-slate-100 border-slate-300'}`}
            >
              <ResetIcon className="w-4 h-4 group-hover:rotate-180 transition-transform duration-500" />
              <span className="hidden sm:inline">Start Over</span>
            </button>
          </div>

          {/* Batch Processing Progress - Inline below buttons */}
          {isProcessingBatch && batchProgress.total > 0 && (
            <div className={`mt-3 p-3 rounded-xl border ${
              isDark
                ? 'bg-slate-800/50 border-slate-700/50'
                : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center flex-shrink-0">
                  <AnalyzeLogoIcon className="w-4 h-4 text-white animate-pulse" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-semibold ${
                    isDark ? 'text-slate-100' : 'text-slate-900'
                  }`}>
                    Batch Processing
                  </p>
                  <p className={`text-xs ${
                    isDark ? 'text-slate-400' : 'text-slate-600'
                  }`}>
                    {globalLoadingMessage || `Processing images...`}
                  </p>
                </div>
              </div>
              {/* Progress bar */}
              <div className={`w-full h-2 rounded-full overflow-hidden ${
                isDark ? 'bg-slate-700' : 'bg-slate-200'
              }`}>
                <div
                  className="h-full bg-indigo-500 rounded-full transition-all duration-300"
                  style={{ width: `${(batchProgress.current / batchProgress.total) * 100}%` }}
                />
              </div>
              <p className={`text-xs mt-2 ${
                isDark ? 'text-slate-400' : 'text-slate-600'
              }`}>
                {batchProgress.current} of {batchProgress.total} images completed
              </p>
            </div>
          )}
    </div>
  );
};
