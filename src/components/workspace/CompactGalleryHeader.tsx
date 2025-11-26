import React, { useState, useRef, useEffect } from 'react';
import type { BatchImage } from '../../types';
import { PhotoIcon, AnalyzeLogoIcon, ResetIcon, CheckIcon, WarningIcon } from '../common/icons';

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
  onReset,
}) => {
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const [isAnalyzeDropdownOpen, setIsAnalyzeDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const analyzeDropdownRef = useRef<HTMLDivElement>(null);

  const totalImages = batch.length;
  const analyzedCount = batch.filter(img => img.status === 'complete').length;
  const processingCount = batch.filter(img => img.status === 'processing').length;
  const errorCount = batch.filter(img => img.status === 'error').length;
  const pendingCount = batch.filter(img => img.status === 'idle').length;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsGalleryOpen(false);
      }
      if (analyzeDropdownRef.current && !analyzeDropdownRef.current.contains(event.target as Node)) {
        setIsAnalyzeDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative flex flex-col lg:flex-row lg:items-center gap-4">
      {/* Gallery Dropdown Button - Glass Toolbar */}
      <div className="relative flex-1 min-w-0" ref={dropdownRef}>
        <button
          onClick={() => setIsGalleryOpen(!isGalleryOpen)}
          className={`w-full flex items-center gap-3 px-5 py-2.5 rounded-full transition-all duration-150 border backdrop-blur-md group shadow-lg hover:shadow-xl ${isGalleryOpen
            ? isDark
              ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-300 shadow-indigo-500/20'
              : 'bg-white border-indigo-300 text-indigo-700 shadow-indigo-500/10'
            : isDark
              ? 'bg-slate-900/60 border-white/10 text-slate-300 hover:bg-slate-800/60 hover:border-white/20'
              : 'bg-white/80 border-white/40 text-slate-700 hover:bg-white hover:border-white/60'
            }`}
        >
          <div className={`p-1.5 rounded-full transition-colors ${isGalleryOpen
            ? isDark ? 'bg-indigo-500/20' : 'bg-indigo-100'
            : isDark ? 'bg-white/5 group-hover:bg-white/10' : 'bg-slate-100 group-hover:bg-slate-200'
            }`}>
            <PhotoIcon className={`w-5 h-5 ${isGalleryOpen
              ? isDark ? 'text-indigo-400' : 'text-indigo-600'
              : isDark ? 'text-slate-400' : 'text-slate-500'
              }`} />
          </div>
          <div className="text-left flex-1">
            <div className="font-bold text-sm">
              {totalImages} {totalImages === 1 ? 'Image' : 'Images'}
            </div>
            <div className={`text-xs flex items-center gap-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {isProcessingBatch ? (
                <span className="text-indigo-500 font-medium animate-pulse">
                  Processing {batchProgress.current}/{batchProgress.total}...
                </span>
              ) : (
                <>
                  <span>{analyzedCount} analyzed</span>
                  {(processingCount > 0 || errorCount > 0) && (
                    <>
                      <span className="w-1 h-1 rounded-full bg-slate-600"></span>
                      <span>
                        {processingCount > 0 && `${processingCount} processing`}
                        {processingCount > 0 && errorCount > 0 && ', '}
                        {errorCount > 0 && `${errorCount} errors`}
                      </span>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Circular Progress Indicator */}
          {isProcessingBatch && batchProgress.total > 0 && (
            <div className="relative w-8 h-8 flex items-center justify-center mr-2">
              <svg className="w-full h-full transform -rotate-90">
                <circle
                  cx="16" cy="16" r="12"
                  stroke="currentColor"
                  strokeWidth="3"
                  fill="none"
                  className={isDark ? "text-slate-700" : "text-slate-200"}
                />
                <circle
                  cx="16" cy="16" r="12"
                  stroke="currentColor"
                  strokeWidth="3"
                  fill="none"
                  strokeDasharray={75.36}
                  strokeDashoffset={75.36 - (75.36 * (batchProgress.current / batchProgress.total))}
                  className="text-indigo-500 transition-all duration-300 ease-out"
                  strokeLinecap="round"
                />
              </svg>
              <div className={`absolute inset-0 flex items-center justify-center text-[8px] font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {Math.round((batchProgress.current / batchProgress.total) * 100)}%
              </div>
            </div>
          )}
          <svg
            className={`w-4 h-4 transition-transform duration-150 ${isGalleryOpen ? 'rotate-180 text-indigo-500' : 'text-slate-400'}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {/* Dropdown Gallery - Premium Grid */}
        {isGalleryOpen && (
          <div className={`absolute top-full left-0 right-0 mt-3 rounded-3xl border shadow-2xl z-[100] origin-top overflow-hidden ${isDark
            ? 'bg-slate-900/95 backdrop-blur-2xl border-white/10 shadow-black/50'
            : 'bg-white/95 backdrop-blur-2xl border-white/40 shadow-slate-200/50'
            }`}>
            <div className="p-5">
              <div className="flex items-center justify-between mb-5">
                <h3 className={`font-bold text-lg ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                  Image Gallery
                </h3>
                <button
                  onClick={() => setIsGalleryOpen(false)}
                  className={`p-2 rounded-xl transition-colors ${isDark ? 'hover:bg-white/10 text-slate-400' : 'hover:bg-slate-100 text-slate-600'}`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 max-h-[400px] overflow-y-auto p-1 -m-1 custom-scrollbar">
                {batch.map(image => {
                  const commercialScore = image.feedback?.match(/Commercial Potential:\s*(\d+)\/5/i)?.[1];
                  const isSelected = image.id === selectedImageId;

                  return (
                    <div
                      key={image.id}
                      className={`relative aspect-square rounded-2xl overflow-hidden cursor-pointer transition-all duration-150 group ${isSelected
                        ? 'ring-2 ring-indigo-500 shadow-lg shadow-indigo-500/25 scale-[0.98]'
                        : isDark
                          ? 'hover:ring-2 hover:ring-indigo-500/50 hover:shadow-lg hover:shadow-indigo-500/10'
                          : 'hover:ring-2 hover:ring-indigo-400 hover:shadow-lg hover:shadow-indigo-500/10'
                        }`}
                      onClick={() => {
                        onImageSelect(image.id);
                        setIsGalleryOpen(false);
                      }}
                    >
                      <img
                        src={`data:${image.file.mimeType};base64,${image.file.base64}`}
                        alt={image.file.file.name}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                      />

                      {/* Gradient Overlay on Hover */}
                      <div className={`absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-150`} />

                      {/* Status Badge */}
                      {image.status === 'processing' && (
                        <div className={`absolute inset-0 backdrop-blur-sm flex items-center justify-center ${isDark ? 'bg-slate-900/60' : 'bg-white/60'}`}>
                          <div className="w-8 h-8 border-3 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                        </div>
                      )}

                      {image.status === 'complete' && commercialScore && (
                        <div className={`absolute top-2 right-2 w-7 h-7 rounded-lg shadow-lg flex flex-col items-center justify-center backdrop-blur-md border border-white/10 ${parseInt(commercialScore) >= 4 ? 'bg-emerald-500/90' :
                          parseInt(commercialScore) >= 3 ? 'bg-indigo-500/90' :
                            'bg-amber-500/90'
                          }`}>
                          <span className="text-white text-[10px] font-bold">{commercialScore}</span>
                        </div>
                      )}

                      {image.status === 'complete' && !commercialScore && (
                        <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-emerald-500 shadow-lg flex items-center justify-center border border-white/20">
                          <CheckIcon className="w-3 h-3 text-white" />
                        </div>
                      )}

                      {image.status === 'error' && (
                        <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-red-500 shadow-lg flex items-center justify-center border border-white/20">
                          <WarningIcon className="w-3 h-3 text-white" />
                        </div>
                      )}

                      {/* Remove Button */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onImageRemove(image.id);
                        }}
                        className={`absolute top-2 left-2 w-7 h-7 rounded-xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-200 backdrop-blur-md z-20 ${isDark ? 'bg-red-500/80 hover:bg-red-600 text-white' : 'bg-white/90 hover:bg-red-50 text-red-500'
                          } shadow-lg scale-90 group-hover:scale-100`}
                        title="Remove image"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  );
                })}

                {/* Add More Button */}
                <div className={`relative aspect-square rounded-2xl border-2 border-dashed transition-all duration-150 group hover:shadow-lg ${isDark
                  ? 'border-slate-700 hover:border-indigo-500 hover:bg-indigo-500/10'
                  : 'border-slate-300 hover:border-indigo-500 hover:bg-indigo-50'
                  }`}>
                  <label htmlFor="compact-add-more" className="w-full h-full flex flex-col items-center justify-center cursor-pointer p-2 text-center gap-2">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ${isDark ? 'bg-slate-800 group-hover:bg-indigo-500/20' : 'bg-slate-100 group-hover:bg-indigo-100'
                      }`}>
                      <svg className={`w-5 h-5 group-hover:text-indigo-500 transition-colors ${isDark ? 'text-slate-500' : 'text-slate-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                    </div>
                    <span className={`text-[10px] uppercase font-bold tracking-wider group-hover:text-indigo-500 transition-colors ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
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

      {/* Action Buttons - Split Layout */}
      <div className="flex items-center gap-3 flex-shrink-0">
        {/* Split Button: Analyze Remaining */}
        <div className="relative flex-1" ref={analyzeDropdownRef}>
          <div className="flex shadow-lg shadow-indigo-500/20 rounded-xl transition-shadow hover:shadow-indigo-500/30">
            {/* Main Action Button */}
            <button
              onClick={onAnalyzeRemaining}
              disabled={anyActionInProgress || batch.every(img => img.status !== 'idle')}
              className="group flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 active:from-indigo-700 active:to-indigo-600 text-white font-bold px-5 py-3 rounded-l-xl transition-all duration-150 disabled:from-slate-400 disabled:to-slate-500 disabled:cursor-not-allowed flex-1 relative overflow-hidden"
            >
              {/* Shine effect */}
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700" />

              <AnalyzeLogoIcon className="w-5 h-5 group-hover:rotate-12 transition-transform relative z-10" />
              <span className="relative z-10">Analyze Remaining</span>
              {pendingCount > 0 && (
                <span className="ml-1 px-2 py-0.5 bg-white/20 rounded-full text-xs font-bold backdrop-blur-sm relative z-10">
                  {pendingCount}
                </span>
              )}
            </button>

            {/* Dropdown Toggle Button */}
            <button
              onClick={() => setIsAnalyzeDropdownOpen(!isAnalyzeDropdownOpen)}
              disabled={anyActionInProgress || batch.every(img => img.status !== 'idle')}
              className="bg-indigo-500 hover:bg-indigo-400 active:bg-indigo-600 text-white font-bold px-3 py-3 rounded-r-xl transition-all duration-150 disabled:bg-slate-500 disabled:cursor-not-allowed border-l border-white/20"
            >
              <svg
                className={`w-4 h-4 transition-transform duration-150 ${isAnalyzeDropdownOpen ? 'rotate-180' : ''}`}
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
            <div className={`absolute top-full left-0 right-0 mt-3 rounded-2xl border shadow-2xl z-50 overflow-hidden origin-top ${isDark ? 'bg-slate-900/95 backdrop-blur-xl border-white/10' : 'bg-white/95 backdrop-blur-xl border-white/40'
              }`}>
              <button
                onClick={() => {
                  onAnalyzeRemaining();
                  setIsAnalyzeDropdownOpen(false);
                }}
                disabled={anyActionInProgress || batch.every(img => img.status !== 'idle')}
                className={`w-full flex items-center gap-4 px-5 py-4 transition-all disabled:opacity-50 disabled:cursor-not-allowed group ${isDark
                  ? 'hover:bg-white/5 text-slate-200'
                  : 'hover:bg-slate-50 text-slate-800'
                  }`}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${isDark ? 'bg-indigo-500/10 group-hover:bg-indigo-500/20' : 'bg-indigo-50 group-hover:bg-indigo-100'
                  }`}>
                  <AnalyzeLogoIcon className={`w-5 h-5 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} />
                </div>
                <div className="flex-1 text-left">
                  <div className="font-bold text-sm">Full Analysis</div>
                  <div className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Feedback, metadata, editorial & suggestions
                  </div>
                </div>
                <div className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${isDark
                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  }`}>
                  Best
                </div>
              </button>

              <div className={`h-px mx-5 ${isDark ? 'bg-white/10' : 'bg-slate-200'}`}></div>

              <button
                onClick={() => {
                  onAnalyzeRemainingMetadataOnly();
                  setIsAnalyzeDropdownOpen(false);
                }}
                disabled={anyActionInProgress || batch.every(img => img.status !== 'idle')}
                className={`w-full flex items-center gap-4 px-5 py-4 transition-all disabled:opacity-50 disabled:cursor-not-allowed group ${isDark
                  ? 'hover:bg-white/5 text-slate-200'
                  : 'hover:bg-slate-50 text-slate-800'
                  }`}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${isDark ? 'bg-indigo-500/10 group-hover:bg-indigo-500/20' : 'bg-indigo-50 group-hover:bg-indigo-100'
                  }`}>
                  <svg className={`w-5 h-5 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </div>
                <div className="flex-1 text-left">
                  <div className="font-bold text-sm">Quick Metadata Only</div>
                  <div className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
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
          className={`group flex items-center justify-center gap-2 font-bold px-4 sm:px-5 py-3 rounded-xl transition-all duration-150 border shadow-sm hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed ${isDark
            ? 'bg-slate-800/40 text-slate-300 hover:bg-slate-700/60 hover:text-white border-white/10'
            : 'bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 border-slate-200'
            }`}
        >
          <ResetIcon className="w-5 h-5 group-hover:rotate-180 transition-transform duration-500" />
          <span className="hidden sm:inline">Start Over</span>
        </button>
      </div>

      {/* Batch Processing Progress - Inline below buttons */}
      {/* Removed overlay as per user request for cleaner UI */}
    </div>
  );
};
