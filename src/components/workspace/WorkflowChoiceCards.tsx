import React, { useState } from 'react';
import { SparklesIcon, PaintBrushIcon, AnalyzeLogoIcon } from '../common/icons';

interface WorkflowChoiceCardsProps {
    isDark: boolean;
    anyActionInProgress: boolean;
    onStartAnalysis: () => void;
    onStartQuickMetadata: () => void;
    onStartAIEditing: () => void;
}

type AnalysisType = 'full' | 'quick';

export const WorkflowChoiceCards: React.FC<WorkflowChoiceCardsProps> = ({
    isDark,
    anyActionInProgress,
    onStartAnalysis,
    onStartQuickMetadata,
    onStartAIEditing
}) => {
    const [analysisType, setAnalysisType] = useState<AnalysisType>('full');

    const handleAnalysisClick = () => {
        if (analysisType === 'full') {
            onStartAnalysis();
        } else {
            onStartQuickMetadata();
        }
    };

    return (
        <div className="w-full space-y-6">
            <div className="text-center space-y-1">
                <h3 className={`text-xl font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                    What would you like to do?
                </h3>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    Choose your workflow to get started
                </p>
            </div>

            <div className="grid md:grid-cols-2 gap-4 max-w-4xl mx-auto">
                {/* Analysis Option with Segmented Control */}
                <div className={`relative backdrop-blur-sm border border-l-4 border-indigo-500 rounded-2xl p-6 shadow-md transition-all duration-150 ${
                    isDark
                        ? 'bg-slate-800/50 border-slate-700'
                        : 'bg-white border-slate-200'
                }`}>
                    <div className="space-y-5">
                        {/* Icon */}
                        <div className={`inline-flex p-4 rounded-2xl transition-all duration-150 ${
                            isDark ? 'bg-indigo-500/10' : 'bg-indigo-100'
                        }`}>
                            <AnalyzeLogoIcon className={`w-8 h-8 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} />
                        </div>

                        {/* Title & Description */}
                        <div className="space-y-2">
                            <h4 className={`text-lg font-bold ${isDark ? 'text-indigo-300' : 'text-indigo-700'}`}>
                                Analyze Image
                            </h4>
                            <p className={`text-sm leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                                {analysisType === 'full'
                                    ? 'Get professional feedback, SEO metadata, and editorial insights to maximize your image\'s commercial potential.'
                                    : 'Generate SEO-optimized title, description, and keywords for faster workflow.'
                                }
                            </p>
                        </div>

                        {/* Segmented Control */}
                        <div className={`flex gap-1 p-1 rounded-lg ${
                            isDark ? 'bg-slate-900/50' : 'bg-slate-100'
                        }`}>
                            <button
                                onClick={() => setAnalysisType('full')}
                                className={`flex-1 px-3 py-2.5 rounded-md text-sm font-medium transition-all duration-150 ${
                                    analysisType === 'full'
                                        ? isDark
                                            ? 'bg-indigo-600 text-white shadow-md'
                                            : 'bg-white text-indigo-700 shadow-sm'
                                        : isDark
                                            ? 'text-slate-400 hover:text-slate-300'
                                            : 'text-slate-600 hover:text-slate-700'
                                }`}
                            >
                                Full Analysis
                            </button>
                            <button
                                onClick={() => setAnalysisType('quick')}
                                className={`flex-1 px-3 py-2.5 rounded-md text-sm font-medium transition-all duration-150 ${
                                    analysisType === 'quick'
                                        ? isDark
                                            ? 'bg-indigo-600 text-white shadow-md'
                                            : 'bg-white text-indigo-700 shadow-sm'
                                        : isDark
                                            ? 'text-slate-400 hover:text-slate-300'
                                            : 'text-slate-600 hover:text-slate-700'
                                }`}
                            >
                                Quick Metadata
                            </button>
                        </div>

                        {/* Feature List based on selection */}
                        <div className="space-y-2">
                            {analysisType === 'full' ? (
                                <>
                                    <div className="flex items-start gap-2 text-xs">
                                        <svg className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                        </svg>
                                        <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>Professional critique & commercial score</span>
                                    </div>
                                    <div className="flex items-start gap-2 text-xs">
                                        <svg className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                        </svg>
                                        <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>SEO-optimized metadata</span>
                                    </div>
                                    <div className="flex items-start gap-2 text-xs">
                                        <svg className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                        </svg>
                                        <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>Editorial compliance & legal info</span>
                                    </div>
                                    <div className="flex items-start gap-2 text-xs">
                                        <svg className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                        </svg>
                                        <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>AI enhancement suggestions</span>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className="flex items-start gap-2 text-xs">
                                        <svg className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                        </svg>
                                        <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>SEO-optimized title</span>
                                    </div>
                                    <div className="flex items-start gap-2 text-xs">
                                        <svg className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                        </svg>
                                        <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>Professional description</span>
                                    </div>
                                    <div className="flex items-start gap-2 text-xs">
                                        <svg className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                        </svg>
                                        <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>Relevant keywords</span>
                                    </div>
                                    <div className={`flex items-center gap-1.5 mt-2 px-2 py-1 rounded-md text-xs font-medium ${
                                        isDark ? 'bg-blue-500/10 text-blue-400' : 'bg-blue-50 text-blue-700'
                                    }`}>
                                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                                        </svg>
                                        Faster • Uses fewer credits
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Action Button */}
                        <button
                            onClick={handleAnalysisClick}
                            disabled={anyActionInProgress}
                            className={`w-full flex items-center justify-center gap-2 px-6 py-3 rounded-lg font-semibold transition-all duration-150 ${
                                isDark
                                    ? 'bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white'
                                    : 'bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white'
                            } disabled:bg-slate-400 disabled:cursor-not-allowed disabled:text-slate-600 active:scale-[0.98] shadow-md hover:shadow-lg`}
                        >
                            <span>Start {analysisType === 'full' ? 'Full Analysis' : 'Quick Metadata'}</span>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                        </button>
                    </div>
                </div>

                {/* AI Editing Option */}
                <div className={`relative backdrop-blur-sm border border-l-4 border-purple-500 rounded-2xl p-6 shadow-md transition-all duration-150 ${
                    isDark
                        ? 'bg-slate-800/50 border-slate-700'
                        : 'bg-white border-slate-200'
                }`}>
                    <div className="space-y-5">
                        {/* Icon */}
                        <div className={`inline-flex p-4 rounded-2xl transition-all duration-150 ${
                            isDark ? 'bg-purple-500/10' : 'bg-purple-100'
                        }`}>
                            <PaintBrushIcon className={`w-8 h-8 ${isDark ? 'text-purple-400' : 'text-purple-600'}`} />
                        </div>

                        {/* Title & Description */}
                        <div className="space-y-2">
                            <h4 className={`text-lg font-bold ${isDark ? 'text-purple-300' : 'text-purple-700'}`}>
                                Enhance with AI
                            </h4>
                            <p className={`text-sm leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                                AI-powered enhancement and manual color adjustments to optimize your images for commercial use.
                            </p>
                        </div>

                        {/* Feature List */}
                        <div className="space-y-2">
                            <div className="flex items-start gap-2 text-xs">
                                <svg className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                                <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>Smart lighting adjustment</span>
                            </div>
                            <div className="flex items-start gap-2 text-xs">
                                <svg className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                                <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>Color enhancement</span>
                            </div>
                            <div className="flex items-start gap-2 text-xs">
                                <svg className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                                <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>Detail sharpening</span>
                            </div>
                            <div className="flex items-start gap-2 text-xs">
                                <svg className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                                <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>Sequential enhancement mode</span>
                            </div>
                        </div>

                        {/* Spacer to match height */}
                        <div className="h-10"></div>

                        {/* Action Button */}
                        <button
                            onClick={onStartAIEditing}
                            disabled={anyActionInProgress}
                            className={`w-full flex items-center justify-center gap-2 px-6 py-3 rounded-lg font-semibold transition-all duration-150 ${
                                isDark
                                    ? 'bg-purple-600 hover:bg-purple-700 active:bg-purple-800 text-white'
                                    : 'bg-purple-600 hover:bg-purple-700 active:bg-purple-800 text-white'
                            } disabled:bg-slate-400 disabled:cursor-not-allowed disabled:text-slate-600 active:scale-[0.98] shadow-md hover:shadow-lg`}
                        >
                            <span>Start Enhancement</span>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
