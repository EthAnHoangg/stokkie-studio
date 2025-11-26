import React from 'react';
import { AnalyzeLogoIcon, SparklesIcon } from '../common/icons';

interface WorkflowChoiceCardsProps {
    isDark: boolean;
    anyActionInProgress: boolean;
    onStartAnalysis: () => void;
    onStartQuickMetadata: () => void;
    onStartAIEditing: () => void;
}

export const WorkflowChoiceCards: React.FC<WorkflowChoiceCardsProps> = ({
    isDark,
    anyActionInProgress,
    onStartAnalysis,
    onStartQuickMetadata,
    onStartAIEditing,
}) => {
    return (
        <div className="grid grid-cols-1 gap-6 animate-fade-in-up">
            {/* Full Analysis Card - Holographic Data Card */}
            <div className={`group relative rounded-3xl p-[1px] transition-all duration-500 hover:scale-[1.01] ${isDark
                ? 'bg-gradient-to-b from-indigo-500/30 to-transparent hover:from-indigo-500/50'
                : 'bg-gradient-to-b from-indigo-200/80 to-transparent hover:from-indigo-300/80'
                }`}>
                <div className={`relative h-full rounded-[23px] p-6 sm:p-8 backdrop-blur-xl border transition-all duration-300 flex flex-col overflow-hidden ${isDark
                    ? 'bg-slate-900/80 border-white/5 hover:border-indigo-500/30 shadow-lg shadow-indigo-500/10'
                    : 'bg-white/80 border-white/60 hover:border-indigo-300 shadow-xl shadow-indigo-500/5'
                    }`}>

                    {/* Ambient Glow */}
                    <div className={`absolute top-0 right-0 w-64 h-64 rounded-full blur-[80px] transition-opacity duration-500 opacity-0 group-hover:opacity-100 pointer-events-none ${isDark ? 'bg-indigo-500/10' : 'bg-indigo-400/10'
                        }`} />

                    <div className="relative z-10 flex items-start gap-6">
                        <div className={`w-16 h-16 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-lg transition-transform duration-500 group-hover:scale-110 group-hover:rotate-3 ${isDark
                            ? 'bg-indigo-500/20 text-indigo-400 shadow-indigo-500/20'
                            : 'bg-indigo-100 text-indigo-600 shadow-indigo-500/10'
                            }`}>
                            <AnalyzeLogoIcon className="w-8 h-8" />
                        </div>
                        <div className="flex-1">
                            <h3 className={`text-xl font-bold mb-2 transition-colors ${isDark ? 'text-white group-hover:text-indigo-300' : 'text-slate-900 group-hover:text-indigo-700'}`}>
                                Full Commercial Analysis
                            </h3>
                            <p className={`text-sm mb-6 leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                                Get comprehensive AI feedback on composition, lighting, and commercial potential. Includes generated metadata, editorial context, and specific enhancement suggestions.
                            </p>

                            <div className="flex flex-wrap gap-3">
                                <button
                                    onClick={onStartAnalysis}
                                    disabled={anyActionInProgress}
                                    className="flex-1 min-w-[140px] flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-white shadow-lg shadow-indigo-500/25 transition-all duration-300 transform active:scale-[0.98] bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
                                >
                                    <AnalyzeLogoIcon className="w-4 h-4" />
                                    <span>Start Analysis</span>
                                </button>

                                <button
                                    onClick={onStartQuickMetadata}
                                    disabled={anyActionInProgress}
                                    className={`flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold transition-all duration-300 border ${isDark
                                        ? 'bg-slate-800/50 border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
                                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                                        } disabled:opacity-50 disabled:cursor-not-allowed`}
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                                    </svg>
                                    <span>Metadata Only</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* AI Editing Card - Holographic Data Card */}
            <div className={`group relative rounded-3xl p-[1px] transition-all duration-500 hover:scale-[1.01] ${isDark
                ? 'bg-gradient-to-b from-purple-500/30 to-transparent hover:from-purple-500/50'
                : 'bg-gradient-to-b from-purple-200/80 to-transparent hover:from-purple-300/80'
                }`}>
                <div className={`relative h-full rounded-[23px] p-6 sm:p-8 backdrop-blur-xl border transition-all duration-300 flex flex-col overflow-hidden ${isDark
                    ? 'bg-slate-900/80 border-white/5 hover:border-purple-500/30 shadow-lg shadow-purple-500/10'
                    : 'bg-white/80 border-white/60 hover:border-purple-300 shadow-xl shadow-purple-500/5'
                    }`}>

                    {/* Ambient Glow */}
                    <div className={`absolute top-0 right-0 w-64 h-64 rounded-full blur-[80px] transition-opacity duration-500 opacity-0 group-hover:opacity-100 pointer-events-none ${isDark ? 'bg-purple-500/10' : 'bg-purple-400/10'
                        }`} />

                    <div className="relative z-10 flex items-start gap-6">
                        <div className={`w-16 h-16 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-lg transition-transform duration-500 group-hover:scale-110 group-hover:rotate-[-3deg] ${isDark
                            ? 'bg-purple-500/20 text-purple-400 shadow-purple-500/20'
                            : 'bg-purple-100 text-purple-600 shadow-purple-500/10'
                            }`}>
                            <SparklesIcon className="w-8 h-8" />
                        </div>
                        <div className="flex-1">
                            <h3 className={`text-xl font-bold mb-2 transition-colors ${isDark ? 'text-white group-hover:text-purple-300' : 'text-slate-900 group-hover:text-purple-700'}`}>
                                AI Enhancement & Editing
                            </h3>
                            <p className={`text-sm mb-6 leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                                Transform your image with professional AI tools. Fix lighting, enhance details, remove objects, or apply creative styles with our advanced editing suite.
                            </p>

                            <button
                                onClick={onStartAIEditing}
                                disabled={anyActionInProgress}
                                className={`w-full flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold transition-all duration-300 shadow-lg transform active:scale-[0.98] ${isDark
                                    ? 'bg-slate-800 text-white hover:bg-slate-700 shadow-black/20 hover:shadow-purple-500/20 border border-white/5'
                                    : 'bg-slate-100 text-slate-900 hover:bg-slate-200 shadow-slate-200/50 hover:shadow-purple-500/10 border border-slate-200'
                                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                            >
                                <SparklesIcon className="w-4 h-4" />
                                <span>Open Editor</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
