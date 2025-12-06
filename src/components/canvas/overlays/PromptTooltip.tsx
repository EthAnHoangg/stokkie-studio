import React from 'react';

interface PromptTooltipProps {
  prompt: string;
  nodeType?: string;
  position: { x: number; y: number };
  isDark: boolean;
  copied?: boolean;
}

export const PromptTooltip: React.FC<PromptTooltipProps> = ({
  prompt,
  nodeType,
  position,
  isDark,
  copied = false
}) => {
  // Truncate very long prompts for tooltip display
  const maxLength = 200;
  const displayPrompt = prompt.length > maxLength 
    ? prompt.slice(0, maxLength) + '...' 
    : prompt;

  return (
    <div
      className="fixed z-50 pointer-events-none"
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
        transform: 'translate(10px, -50%)' // Position to the right of cursor
      }}
    >
      <div 
        className={`${
          isDark 
            ? 'bg-slate-900/95 border-slate-700/80 text-slate-100' 
            : 'bg-white/95 border-slate-300/80 text-slate-900'
        } border rounded-xl shadow-2xl backdrop-blur-xl max-w-sm animate-in fade-in slide-in-from-left-2 duration-200`}
      >
        {/* Header */}
        <div className={`px-4 py-2 border-b ${isDark ? 'border-slate-700/50' : 'border-slate-200/50'} flex items-center gap-2`}>
          <svg 
            className={`${isDark ? 'text-indigo-400' : 'text-indigo-600'} w-4 h-4`} 
            viewBox="0 0 24 24" 
            fill="none" 
            stroke="currentColor" 
            strokeWidth="2" 
            strokeLinecap="round" 
            strokeLinejoin="round"
          >
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
          <span className={`text-xs font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
            Generation Prompt
            {nodeType && <span className="opacity-60 ml-1">({nodeType})</span>}
          </span>
        </div>
        
        {/* Content */}
        <div className="px-4 py-3">
          <p className={`text-sm leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
            {displayPrompt}
          </p>
        </div>

        {/* Footer hint */}
        <div className={`px-4 py-2 border-t ${isDark ? 'border-slate-700/50 bg-slate-800/30' : 'border-slate-200/50 bg-slate-50/50'}`}>
          {copied ? (
            <div className="flex items-center gap-2 text-xs">
              <svg className="w-3 h-3 text-green-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span className="text-green-500 font-semibold">Copied!</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs opacity-60">
              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
              <span>Click icon to copy prompt</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PromptTooltip;


