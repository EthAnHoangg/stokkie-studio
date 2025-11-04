import React, { useState } from 'react';
import type { ImageMetadata } from '../../types';
import { CopyIcon, CheckIcon } from '../common/icons';

interface MetadataDisplayProps {
  metadata: ImageMetadata | null;
  isDark?: boolean;
}

export const MetadataDisplay: React.FC<MetadataDisplayProps> = ({ metadata, isDark = true }) => {
  const [copied, setCopied] = useState<string | null>(null);

  const handleCopy = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopied(field);
    setTimeout(() => setCopied(null), 2000);
  };

  const copyAll = () => {
    if (!metadata) return;
    const allText = `Title: ${metadata.title}\n\nDescription: ${metadata.description}\n\nKeywords: ${metadata.keywords.join(', ')}`;
    handleCopy(allText, 'all');
  };

  if (!metadata) return null;

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold text-[var(--text-primary)]">Generated Metadata</h3>
        <button onClick={copyAll} className={`flex items-center text-sm px-3 py-1 rounded-md transition-all backdrop-blur-sm border ${isDark ? 'bg-white/10 hover:bg-white/20 border-[var(--border-secondary)]/60' : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'}`}> 
          {copied === 'all' ? <CheckIcon className="w-4 h-4 mr-1 text-green-400"/> : <CopyIcon className="w-4 h-4 mr-1"/>}
          Copy All
        </button>
      </div>
      <div>
        <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-sky-400' : 'text-sky-700'}`}>Title</label>
        <p className={`p-3 rounded-md text-[var(--text-secondary)] text-sm border ${isDark ? 'bg-black/20 border-[var(--border-primary)]/80' : 'bg-white border-slate-300 text-slate-800'}`}>{metadata.title}</p>
      </div>
      <div>
        <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-sky-400' : 'text-sky-700'}`}>Description</label>
        <p className={`p-3 rounded-md text-[var(--text-secondary)] text-sm leading-relaxed border ${isDark ? 'bg-black/20 border-[var(--border-primary)]/80' : 'bg-white border-slate-300 text-slate-800'}`}>{metadata.description}</p>
      </div>
      <div>
        <label className={`block text-sm font-medium mb-1 ${isDark ? 'text-sky-400' : 'text-sky-700'}`}>Keywords</label>
        <div className={`flex flex-wrap gap-2 p-3 rounded-md border ${isDark ? 'bg-black/20 border-[var(--border-primary)]/80' : 'bg-white border-slate-300'}`}>
          {metadata.keywords.map((kw, i) => (
            <span key={i} className={`${isDark ? 'bg-sky-500/10 text-sky-200 border-sky-500/20' : 'bg-sky-100 text-sky-800 border-sky-200'} text-xs font-medium px-2.5 py-1 rounded-full border`}>{kw}</span>
          ))}
        </div>
      </div>
    </div>
  );
};


