import React from 'react';
import { PhotoIcon } from '../../common/icons';

interface EmptyStateProps {
  isDark: boolean;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ isDark }) => {
  return (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
      <div className="text-center">
        <div className={`w-24 h-24 mx-auto mb-4 rounded-full flex items-center justify-center ${isDark ? 'bg-slate-800/50' : 'bg-slate-100'}`}>
          <PhotoIcon className={`w-12 h-12 ${isDark ? 'text-slate-600' : 'text-slate-400'}`} />
        </div>
        <h3 className={`text-xl font-semibold mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Empty Workflow</h3>
        <p className={`${isDark ? 'text-slate-500' : 'text-slate-600'} mb-2`}>Upload an image or create an empty node to start</p>
        <p className={`text-xs ${isDark ? 'text-slate-600' : 'text-slate-500'}`}>Click a node or the green right circle to add a child</p>
      </div>
    </div>
  );
};

export default EmptyState;


