import React from 'react';
import { useTheme } from '../../contexts/ThemeContext';

interface LoadingOverlayProps {
  message: string;
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ message }) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  
  return (
    <div className={`fixed inset-0 backdrop-blur-xl flex flex-col items-center justify-center z-50 ${isDark ? 'bg-slate-950/70' : 'bg-white/70'}`}>
      <div className="w-16 h-16 border-4 border-t-blue-500 border-r-cyan-500 border-b-blue-500 border-slate-300/50 rounded-full animate-spin mb-4 shadow-lg shadow-blue-500/25"></div>
      <p className={`text-xl font-semibold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>{message}</p>
    </div>
  );
};


