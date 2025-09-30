import React from 'react';

export const WorkspaceLoader: React.FC<{ message: string }> = ({ message }) => (
  <div className="w-full aspect-video bg-black/40 backdrop-blur-sm border border-[var(--border-primary)]/60 rounded-lg flex flex-col items-center justify-center text-center p-4">
    <div className="w-12 h-12 border-4 border-t-blue-500 border-r-cyan-500 border-[var(--border-primary)]/50 rounded-full animate-spin shadow-lg shadow-blue-500/20"></div>
    <p className="mt-4 text-[var(--text-secondary)]">{message}</p>
  </div>
);


