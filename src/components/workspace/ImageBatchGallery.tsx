import React, { useMemo } from 'react';
import type { BatchImage } from '../../types';
import { PhotoIcon, UploadIcon, CheckIcon, WarningIcon } from '../common/icons';

interface ImageBatchGalleryProps {
    batch: BatchImage[];
    selectedImageId: string | null;
    isDark: boolean;
    onImageSelect: (id: string) => void;
    onImageRemove: (id: string) => void;
    onAddMore: (files: FileList | null) => void;
}

// Helper to extract commercial score from feedback
const getCommercialScore = (feedback: string | null): number | null => {
    if (!feedback) return null;
    const match = feedback.match(/Commercial Potential:\s*(\d+)\/5/i);
    return match ? parseInt(match[1]) : null;
};

// Helper to determine border color based on analysis
const getImageBorderColor = (image: BatchImage, isDark: boolean): string => {
    if (image.status !== 'complete') return '';

    const score = getCommercialScore(image.feedback);
    const hasIssues = image.editorialInfo?.modelReleaseRequired ||
                     image.editorialInfo?.propertyReleaseRequired ||
                     image.editorialInfo?.contentSafety.riskLevel === 'high';

    if (hasIssues) {
        return isDark ? 'ring-2 ring-amber-500/50' : 'ring-2 ring-amber-400/50';
    }
    if (score && score >= 4) {
        return isDark ? 'ring-2 ring-green-500/50' : 'ring-2 ring-green-400/50';
    }
    if (score && score >= 3) {
        return isDark ? 'ring-2 ring-blue-500/50' : 'ring-2 ring-blue-400/50';
    }
    return '';
};

export const ImageBatchGallery: React.FC<ImageBatchGalleryProps> = ({
    batch,
    selectedImageId,
    isDark,
    onImageSelect,
    onImageRemove,
    onAddMore
}) => {
    return (
        <div className={`backdrop-blur-lg border rounded-2xl p-8 shadow-lg ${isDark ? 'bg-slate-900/40 border-slate-700/50' : 'bg-white border-slate-200'}`}>
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-xl ${isDark ? 'bg-sky-500/10' : 'bg-sky-50'}`}>
                        <PhotoIcon className={`w-6 h-6 ${isDark ? 'text-sky-400' : 'text-sky-600'}`}/>
                    </div>
                    <div>
                        <h2 className={`text-2xl font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>Image Gallery</h2>
                        <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{batch.length} {batch.length === 1 ? 'image' : 'images'} uploaded</p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                {batch.map(image => {
                    const borderColor = getImageBorderColor(image, isDark);
                    const commercialScore = getCommercialScore(image.feedback);

                    return (
                    <div
                        key={image.id}
                        className={`relative aspect-square rounded-xl overflow-hidden transition-all duration-300 group cursor-pointer ${
                            selectedImageId === image.id
                                ? 'ring-2 ring-sky-500 shadow-lg shadow-sky-500/25'
                                : borderColor
                                    ? borderColor + ' hover:shadow-lg'
                                    : isDark
                                        ? 'ring-1 ring-slate-700/50 hover:ring-slate-600 hover:shadow-lg'
                                        : 'ring-1 ring-slate-200 hover:ring-slate-300 hover:shadow-lg'
                        }`}
                    >
                        <button
                            onClick={() => onImageSelect(image.id)}
                            className="w-full h-full focus:outline-none relative"
                        >
                            <img
                                src={`data:${image.file.mimeType};base64,${image.file.base64}`}
                                alt={image.file.file.name}
                                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                            <div className={`absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-center p-3 ${selectedImageId === image.id ? 'opacity-100' : ''}`}>
                                <p className="text-xs text-center text-white font-medium line-clamp-2">{image.file.file.name}</p>
                            </div>

                            {image.status === 'processing' && (
                                <div className={`absolute inset-0 backdrop-blur-sm flex flex-col items-center justify-center gap-3 ${isDark ? 'bg-slate-900/80' : 'bg-white/80'}`}>
                                    <div className="w-8 h-8 border-3 border-t-sky-500 border-sky-200 rounded-full animate-spin"></div>
                                    <p className={`text-xs font-medium ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Processing...</p>
                                </div>
                            )}
                            {image.status === 'complete' && commercialScore !== null && (
                                <div className={`absolute top-2 right-2 w-8 h-8 rounded-lg shadow-lg flex flex-col items-center justify-center backdrop-blur-sm ${
                                    commercialScore >= 4 ? 'bg-green-500' :
                                    commercialScore >= 3 ? 'bg-blue-500' :
                                    'bg-amber-500'
                                }`}>
                                    <span className="text-white text-xs font-bold">{commercialScore}</span>
                                    <span className="text-white text-[8px] opacity-80">/5</span>
                                </div>
                            )}
                            {image.status === 'complete' && commercialScore === null && (
                                <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-green-500 shadow-lg flex items-center justify-center">
                                    <CheckIcon className="w-4 h-4 text-white"/>
                                </div>
                            )}
                            {image.status === 'error' && (
                                <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-red-500 shadow-lg flex items-center justify-center">
                                    <WarningIcon className="w-3 h-3 text-white"/>
                                </div>
                            )}
                        </button>

                        {/* Remove button */}
                        {/* Remove Button - z-20 ensures it appears above gradient overlays */}
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onImageRemove(image.id);
                            }}
                            className={`absolute top-2 left-2 w-7 h-7 rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-200 z-20 backdrop-blur-sm ${isDark ? 'bg-red-500/90 hover:bg-red-600' : 'bg-red-500 hover:bg-red-600'} text-white shadow-lg`}
                            title="Remove image"
                        >
                            ×
                        </button>
                    </div>
                    );
                })}

                {/* Add More Images button */}
                <div className={`relative aspect-square rounded-xl border-2 border-dashed transition-all duration-300 group hover:shadow-lg ${isDark ? 'border-slate-700 hover:border-sky-500 hover:bg-sky-500/5' : 'border-slate-300 hover:border-sky-500 hover:bg-sky-50'}`}>
                    <label htmlFor="add-more-upload" className="w-full h-full flex flex-col items-center justify-center cursor-pointer p-4 text-center gap-2">
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-300 ${isDark ? 'bg-slate-800 group-hover:bg-sky-500/20' : 'bg-slate-100 group-hover:bg-sky-100'}`}>
                            <UploadIcon className={`w-6 h-6 group-hover:text-sky-500 transition-colors ${isDark ? 'text-slate-500' : 'text-slate-400'}`} />
                        </div>
                        <div>
                            <span className={`text-sm group-hover:text-sky-500 transition-colors font-semibold block ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Add More</span>
                            <span className={`text-xs group-hover:text-sky-500 transition-colors ${isDark ? 'text-slate-600' : 'text-slate-500'}`}>Upload images</span>
                        </div>
                    </label>
                    <input
                        id="add-more-upload"
                        type="file"
                        className="hidden"
                        accept="image/*"
                        multiple
                        onChange={(e) => onAddMore(e.target.files)}
                    />
                </div>
            </div>
        </div>
    );
};
