import React, { useState } from 'react';
import type { ImageMetadata } from '../../types';
import { CopyIcon, CheckIcon } from '../common/icons';

interface MetadataDisplayProps {
  metadata: ImageMetadata | null;
}

export const MetadataDisplay: React.FC<MetadataDisplayProps> = ({ metadata }) => {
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
        <button onClick={copyAll} className="flex items-center text-sm bg-white/10 backdrop-blur-sm px-3 py-1 rounded-md hover:bg-white/20 hover:shadow-md transition-all border border-[var(--border-secondary)]/60">
          {copied === 'all' ? <CheckIcon className="w-4 h-4 mr-1 text-green-400"/> : <CopyIcon className="w-4 h-4 mr-1"/>}
          Copy All
        </button>
      </div>
      <div>
        <label className="block text-sm font-medium text-sky-400 mb-1">Title</label>
        <p className="p-3 bg-black/20 rounded-md text-[var(--text-secondary)] text-sm border border-[var(--border-primary)]/80">{metadata.title}</p>
      </div>
      <div>
        <label className="block text-sm font-medium text-sky-400 mb-1">Description</label>
        <p className="p-3 bg-black/20 rounded-md text-[var(--text-secondary)] text-sm leading-relaxed border border-[var(--border-primary)]/80">{metadata.description}</p>
      </div>
      <div>
        <label className="block text-sm font-medium text-sky-400 mb-1">Keywords</label>
        <div className="flex flex-wrap gap-2 p-3 bg-black/20 rounded-md border border-[var(--border-primary)]/80">
          {metadata.keywords.map((kw, i) => (
            <span key={i} className="bg-sky-500/10 text-sky-200 text-xs font-medium px-2.5 py-1 rounded-full border border-sky-500/20">{kw}</span>
          ))}
        </div>
      </div>
    </div>
  );
};


