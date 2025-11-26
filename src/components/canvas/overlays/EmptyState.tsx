import React from 'react';
import { PhotoIcon } from '../../common/icons';

interface EmptyStateProps {
  isDark: boolean;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ isDark }) => {
  return (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
      <div className="text-center">
        <div className={`w-24 h-24 mx-auto mb-6 rounded-3xl flex items-center justify-center shadow-2xl shadow-indigo-500/20 ${isDark ? 'bg-gradient-to-br from-slate-800 to-slate-900 border border-white/5' : 'bg-white border border-slate-100'}`}>
          <PhotoIcon className={`w-12 h-12 ${isDark ? 'text-indigo-400' : 'text-indigo-500'}`} />
        </div>
        <h3 className={`text-2xl font-display font-bold mb-3 ${isDark ? 'text-white' : 'text-slate-900'}`}>Empty Workflow</h3>
        <p className={`${isDark ? 'text-slate-400' : 'text-slate-500'} mb-2 text-lg`}>Upload an image or create an empty node to start</p>
        <p className={`text-sm font-medium ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>Click a node or the green right circle to add a child</p>
      </div>
    </div>
  );
};

export default EmptyState;


