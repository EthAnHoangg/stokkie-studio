import React from 'react';

interface LoadingOverlayProps {
  message: string;
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ message }) => (
  <div className="fixed inset-0 bg-[var(--bg-primary)]/70 backdrop-blur-xl flex flex-col items-center justify-center z-50">
    <div className="w-16 h-16 border-4 border-t-blue-500 border-r-cyan-500 border-b-blue-500 border-[var(--border-primary)]/50 rounded-full animate-spin mb-4 shadow-lg shadow-blue-500/25"></div>
    <p className="text-xl text-[var(--text-primary)] font-semibold">{message}</p>
  </div>
);


