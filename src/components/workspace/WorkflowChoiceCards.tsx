import React from 'react';
import { SparklesIcon, PaintBrushIcon, AnalyzeLogoIcon } from '../common/icons';

interface WorkflowChoiceCardsProps {
    isDark: boolean;
    anyActionInProgress: boolean;
    onStartAnalysis: () => void;
    onStartAIEditing: () => void;
}

export const WorkflowChoiceCards: React.FC<WorkflowChoiceCardsProps> = ({
    isDark,
    anyActionInProgress,
    onStartAnalysis,
    onStartAIEditing
}) => {
    return (
        <div className="w-full space-y-8">
            <div className="text-center space-y-2">
                <h3 className={`text-3xl font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                    What would you like to do?
                </h3>
                <p className={`text-base ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    Choose your workflow to get started
                </p>
            </div>

            <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
                {/* Analysis Option */}
                <button
                    onClick={onStartAnalysis}
                    disabled={anyActionInProgress}
                    className={`group relative overflow-hidden backdrop-blur-sm border rounded-2xl p-8 hover:shadow-2xl transition-all duration-300 text-left disabled:opacity-50 disabled:cursor-not-allowed ${
                        isDark
                            ? 'bg-gradient-to-br from-blue-500/10 to-cyan-500/10 border-blue-500/20 hover:border-blue-400/40 hover:shadow-blue-500/20'
                            : 'bg-gradient-to-br from-blue-50 to-cyan-50/50 border-blue-200 hover:border-blue-300 hover:shadow-blue-200'
                    }`}
                >
                    <div className="relative z-10 space-y-6">
                        <div className={`inline-flex p-4 rounded-2xl transition-all duration-300 ${
                            isDark ? 'bg-blue-500/10 group-hover:bg-blue-500/20' : 'bg-blue-100 group-hover:bg-blue-200'
                        }`}>
                            <AnalyzeLogoIcon className={`w-8 h-8 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                        </div>
                        <div className="space-y-3">
                            <h4 className={`text-2xl font-bold ${isDark ? 'text-blue-300' : 'text-blue-700'}`}>
                                Analyze Image
                            </h4>
                            <p className={`text-sm leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                                Get professional feedback, SEO metadata, and editorial insights to maximize your image's commercial potential.
                            </p>
                        </div>
                        <div className={`inline-flex items-center gap-2 text-sm font-semibold group-hover:gap-3 transition-all ${
                            isDark ? 'text-blue-400' : 'text-blue-600'
                        }`}>
                            <span>Start Analysis</span>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                        </div>
                    </div>
                    <div className={`absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 ${
                        isDark ? 'bg-gradient-to-br from-blue-500/5 to-cyan-500/5' : 'bg-gradient-to-br from-blue-100/50 to-cyan-100/50'
                    }`}></div>
                </button>

                {/* AI Editing Option */}
                <button
                    onClick={onStartAIEditing}
                    disabled={anyActionInProgress}
                    className={`group relative overflow-hidden backdrop-blur-sm border rounded-2xl p-8 hover:shadow-2xl transition-all duration-300 text-left disabled:opacity-50 disabled:cursor-not-allowed ${
                        isDark
                            ? 'bg-gradient-to-br from-violet-500/10 to-purple-500/10 border-violet-500/20 hover:border-violet-400/40 hover:shadow-violet-500/20'
                            : 'bg-gradient-to-br from-violet-50 to-purple-50/50 border-violet-200 hover:border-violet-300 hover:shadow-violet-200'
                    }`}
                >
                    <div className="relative z-10 space-y-6">
                        <div className={`inline-flex p-4 rounded-2xl transition-all duration-300 ${
                            isDark ? 'bg-purple-500/10 group-hover:bg-purple-500/20' : 'bg-purple-100 group-hover:bg-purple-200'
                        }`}>
                            <PaintBrushIcon className={`w-8 h-8 ${isDark ? 'text-purple-400' : 'text-purple-600'}`} />
                        </div>
                        <div className="space-y-3">
                            <h4 className={`text-2xl font-bold ${isDark ? 'text-purple-300' : 'text-purple-700'}`}>
                                Enhance with AI
                            </h4>
                            <p className={`text-sm leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                                AI-powered enhancement and manual color adjustments to optimize your images for commercial use.
                            </p>
                        </div>
                        <div className={`inline-flex items-center gap-2 text-sm font-semibold group-hover:gap-3 transition-all ${
                            isDark ? 'text-purple-400' : 'text-purple-600'
                        }`}>
                            <span>Start Enhancement</span>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                        </div>
                    </div>
                    <div className={`absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 ${
                        isDark ? 'bg-gradient-to-br from-violet-500/5 to-purple-500/5' : 'bg-gradient-to-br from-violet-100/50 to-purple-100/50'
                    }`}></div>
                </button>
            </div>
        </div>
    );
};
