import React from 'react';
import { useTheme } from '../../contexts/ThemeContext';

export const WorkspaceLoader: React.FC<{ message: string }> = ({ message }) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  
  return (
    <div className={`w-full aspect-video backdrop-blur-sm rounded-lg flex flex-col items-center justify-center text-center p-4 ${isDark ? 'bg-black/40' : 'bg-slate-200/40'}`}>
      <div className="w-12 h-12 border-4 border-t-blue-500 border-r-cyan-500 border-slate-300/50 rounded-full animate-spin shadow-lg shadow-blue-500/20"></div>
      <p className={`mt-4 ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>{message}</p>
    </div>
  );
};


