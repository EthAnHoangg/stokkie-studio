import React, { useMemo } from 'react';
import type { BatchImage } from '../../types';
import { CheckIcon, WarningIcon, SparklesIcon } from '../common/icons';

interface AnalysisResultsSummaryProps {
  image: BatchImage;
  isDark: boolean;
  onEnhance: () => void;
  onExportMetadata: () => void;
}

export const AnalysisResultsSummary: React.FC<AnalysisResultsSummaryProps> = ({
  image,
  isDark,
  onEnhance,
  onExportMetadata
}) => {
  // Extract commercial potential score from feedback
  const commercialScore = useMemo(() => {
    if (!image.feedback) return null;
    const match = image.feedback.match(/Commercial Potential:\s*(\d+)\/5/i);
    return match ? parseInt(match[1]) : null;
  }, [image.feedback]);

  // Extract other scores
  const scores = useMemo(() => {
    if (!image.feedback) return null;
    const composition = image.feedback.match(/Composition:\s*(\d+)\/5/i);
    const lighting = image.feedback.match(/Lighting:\s*(\d+)\/5/i);
    const focus = image.feedback.match(/Focus:\s*(\d+)\/5/i);
    const color = image.feedback.match(/Color:\s*(\d+)\/5/i);

    return {
      composition: composition ? parseInt(composition[1]) : 0,
      lighting: lighting ? parseInt(lighting[1]) : 0,
      focus: focus ? parseInt(focus[1]) : 0,
      color: color ? parseInt(color[1]) : 0,
    };
  }, [image.feedback]);

  // Determine critical issues
  const criticalIssues = useMemo(() => {
    const issues: string[] = [];
    if (image.editorialInfo?.modelReleaseRequired) {
      issues.push('Model Release Required');
    }
    if (image.editorialInfo?.propertyReleaseRequired) {
      issues.push('Property Release Required');
    }
    if (image.editorialInfo?.contentSafety.riskLevel === 'high') {
      issues.push('High Risk Content');
    }
    if (image.editorialInfo?.contentSafety.riskLevel === 'medium') {
      issues.push('Medium Risk Content');
    }
    return issues;
  }, [image.editorialInfo]);

  // Overall status
  const overallStatus = useMemo(() => {
    if (criticalIssues.length > 0) return 'warning';
    if (commercialScore && commercialScore >= 4) return 'excellent';
    if (commercialScore && commercialScore >= 3) return 'good';
    return 'needs-improvement';
  }, [criticalIssues, commercialScore]);

  const getScoreColor = (score: number) => {
    if (score >= 4) return isDark ? 'text-green-400' : 'text-green-600';
    if (score >= 3) return isDark ? 'text-yellow-400' : 'text-yellow-600';
    return isDark ? 'text-red-400' : 'text-red-600';
  };

  const getScoreBackground = (score: number) => {
    if (score >= 4) return isDark ? 'bg-green-500/10 border-green-500/20' : 'bg-green-50 border-green-200';
    if (score >= 3) return isDark ? 'bg-yellow-500/10 border-yellow-500/20' : 'bg-yellow-50 border-yellow-200';
    return isDark ? 'bg-red-500/10 border-red-500/20' : 'bg-red-50 border-red-200';
  };

  if (!image.feedback && !image.metadata && !image.editorialInfo) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Overall Status Banner */}
      <div className={`rounded-2xl p-6 border ${
        overallStatus === 'excellent' ? (isDark ? 'bg-green-500/10 border-green-500/20' : 'bg-green-50 border-green-200') :
        overallStatus === 'good' ? (isDark ? 'bg-blue-500/10 border-blue-500/20' : 'bg-blue-50 border-blue-200') :
        overallStatus === 'warning' ? (isDark ? 'bg-amber-500/10 border-amber-500/20' : 'bg-amber-50 border-amber-200') :
        (isDark ? 'bg-slate-500/10 border-slate-700/50' : 'bg-slate-50 border-slate-200')
      }`}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              {overallStatus === 'warning' ? (
                <WarningIcon className={`w-6 h-6 ${isDark ? 'text-amber-400' : 'text-amber-600'}`} />
              ) : (
                <CheckIcon className={`w-6 h-6 ${isDark ? 'text-green-400' : 'text-green-600'}`} />
              )}
              <h3 className={`text-2xl font-bold ${
                overallStatus === 'excellent' ? (isDark ? 'text-green-300' : 'text-green-700') :
                overallStatus === 'good' ? (isDark ? 'text-blue-300' : 'text-blue-700') :
                overallStatus === 'warning' ? (isDark ? 'text-amber-300' : 'text-amber-700') :
                (isDark ? 'text-slate-300' : 'text-slate-700')
              }`}>
                {overallStatus === 'excellent' ? 'Excellent Image!' :
                 overallStatus === 'good' ? 'Good Quality Image' :
                 overallStatus === 'warning' ? 'Action Required' :
                 'Needs Improvement'}
              </h3>
            </div>
            <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {overallStatus === 'excellent' ? 'This image meets high commercial standards and is ready for stock photography platforms.' :
               overallStatus === 'good' ? 'This image is suitable for stock photography with minor considerations.' :
               overallStatus === 'warning' ? 'Please review and address the issues below before submission.' :
               'Consider enhancing this image to improve its commercial viability.'}
            </p>
          </div>

          {/* Commercial Potential Score */}
          {commercialScore !== null && (
            <div className={`flex-shrink-0 w-24 h-24 rounded-2xl border flex flex-col items-center justify-center ${getScoreBackground(commercialScore)}`}>
              <div className={`text-4xl font-bold ${getScoreColor(commercialScore)}`}>
                {commercialScore}
              </div>
              <div className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                / 5
              </div>
              <div className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-500'} mt-1`}>
                Commercial
              </div>
            </div>
          )}
        </div>

        {/* Critical Issues */}
        {criticalIssues.length > 0 && (
          <div className="mt-4 pt-4 border-t border-current/10">
            <h4 className={`text-sm font-semibold mb-2 ${isDark ? 'text-amber-300' : 'text-amber-700'}`}>
              Critical Issues ({criticalIssues.length})
            </h4>
            <div className="flex flex-wrap gap-2">
              {criticalIssues.map((issue, i) => (
                <span key={i} className={`flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-full border ${isDark ? 'bg-red-500/10 text-red-200 border-red-500/20' : 'bg-red-100 text-red-800 border-red-200'}`}>
                  <WarningIcon className="w-3 h-3" />
                  {issue}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Quick Stats Grid */}
      {scores && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className={`rounded-xl p-4 border ${isDark ? 'bg-slate-800/50 border-slate-700/50' : 'bg-white border-slate-200'}`}>
            <div className={`text-xs font-medium mb-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              Composition
            </div>
            <div className={`text-2xl font-bold ${getScoreColor(scores.composition)}`}>
              {scores.composition}/5
            </div>
          </div>

          <div className={`rounded-xl p-4 border ${isDark ? 'bg-slate-800/50 border-slate-700/50' : 'bg-white border-slate-200'}`}>
            <div className={`text-xs font-medium mb-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              Lighting
            </div>
            <div className={`text-2xl font-bold ${getScoreColor(scores.lighting)}`}>
              {scores.lighting}/5
            </div>
          </div>

          <div className={`rounded-xl p-4 border ${isDark ? 'bg-slate-800/50 border-slate-700/50' : 'bg-white border-slate-200'}`}>
            <div className={`text-xs font-medium mb-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              Focus
            </div>
            <div className={`text-2xl font-bold ${getScoreColor(scores.focus)}`}>
              {scores.focus}/5
            </div>
          </div>

          <div className={`rounded-xl p-4 border ${isDark ? 'bg-slate-800/50 border-slate-700/50' : 'bg-white border-slate-200'}`}>
            <div className={`text-xs font-medium mb-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              Color
            </div>
            <div className={`text-2xl font-bold ${getScoreColor(scores.color)}`}>
              {scores.color}/5
            </div>
          </div>
        </div>
      )}

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-3">
        <button
          onClick={onEnhance}
          className="flex items-center gap-2 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 text-white font-semibold px-6 py-3 rounded-xl shadow-lg shadow-violet-500/25 hover:shadow-xl hover:shadow-violet-500/30 transition-all"
        >
          <SparklesIcon className="w-5 h-5" />
          Enhance Image
        </button>

        {image.metadata && (
          <button
            onClick={onExportMetadata}
            className={`flex items-center gap-2 font-semibold px-6 py-3 rounded-xl transition-all border shadow-md ${isDark ? 'bg-slate-800/50 hover:bg-slate-700/50 text-slate-200 border-slate-700' : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'}`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Export Metadata
          </button>
        )}
      </div>
    </div>
  );
};
