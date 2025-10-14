import React, { useMemo } from 'react';

interface FeedbackDisplayProps {
  feedback: string | null;
  isDark?: boolean;
}

export const FeedbackDisplay: React.FC<FeedbackDisplayProps> = ({ feedback, isDark = true }) => {
  const formattedFeedback = useMemo(() => {
    if (!feedback) return null;

    let formatted = feedback
      .replace(/^### (.*)$/gm, '<h3 class="text-lg font-semibold text-[var(--text-primary)] mt-6 mb-3">$1</h3>')
      .replace(/^## (.*)$/gm, '<h2 class="text-xl font-semibold text-[var(--text-primary)] mt-6 mb-4">$1</h2>')
      .replace(/\*\*Strengths\*\*/g, `<div class="mt-6 mb-3"><strong class="${isDark ? 'text-green-400' : 'text-green-700'} text-lg font-semibold">Strengths</strong></div>`)
      .replace(/\*\*Weaknesses\*\*/g, `<div class="mt-6 mb-3"><strong class="${isDark ? 'text-amber-400' : 'text-amber-700'} text-lg font-semibold">Weaknesses</strong></div>`)
      .replace(/\*\*Suggestions for Improvement\*\*/g, `<div class="mt-6 mb-3"><strong class="${isDark ? 'text-sky-400' : 'text-sky-700'} text-lg font-semibold">Suggestions for Improvement</strong></div>`)
      .replace(/\*\*(.*?)\*\*/g, '<strong class="font-semibold text-[var(--text-primary)]">$1</strong>');

    // Convert bullets that start with "* " into a list
    formatted = formatted.replace(/(?:^[\s]*\* .+(?:\n|$))+/gm, (match) => {
      const items = match.trim().split('\n')
        .filter(line => line.trim().startsWith('*'))
        .map(item => {
          const content = item.replace(/^[\s]*\*\s*/, '').trim();
          return `<li class="text-[var(--text-secondary)] leading-relaxed mb-2">${content}</li>`;
        }).join('');
      return `<ul class="list-disc list-inside space-y-1 pl-4 mt-2 mb-4">${items}</ul>`;
    });

    // Convert bullets that start with "- " into a list (scorecard compatibility)
    formatted = formatted.replace(/(?:^[\s]*- .+(?:\n|$))+/gm, (match) => {
      const items = match.trim().split('\n')
        .filter(line => /^\s*-\s+/.test(line))
        .map(item => {
          const content = item.replace(/^[\s]*-\s*/, '').trim();
          return `<li class="text-[var(--text-secondary)] leading-relaxed mb-2">${content}</li>`;
        }).join('');
      return `<ul class="list-disc list-inside space-y-1 pl-4 mt-2 mb-4">${items}</ul>`;
    });

    formatted = formatted.replace(/(?:^[\s]*\d+\. .+(?:\n|$))+/gm, (match) => {
      const items = match.trim().split('\n')
        .filter(line => /^\s*\d+\./.test(line))
        .map(item => {
          const content = item.replace(/^[\s]*\d+\.\s*/, '').trim();
          return `<li class="text-[var(--text-secondary)] leading-relaxed mb-2">${content}</li>`;
        }).join('');
      return `<ol class="list-decimal list-inside space-y-1 pl-4 mt-2 mb-4">${items}</ol>`;
    });

    formatted = formatted.replace(/\n\s*\n/g, '</p><p class="mt-3 text-[var(--text-secondary)]">');

    if (!formatted.includes('<p>') && !formatted.startsWith('<')) {
      formatted = `<p class="text-[var(--text-secondary)]">${formatted}</p>`;
    }

    return formatted;
  }, [feedback]);

  if (!feedback) return null;

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4">AI Analysis & Feedback</h3>
      <div 
        className={`prose prose-sm ${isDark ? 'prose-invert' : ''} max-w-none text-[var(--text-secondary)] space-y-4`} 
        dangerouslySetInnerHTML={{ __html: formattedFeedback || '' }} 
      />
    </div>
  );
};


