import React from 'react';
import { SparklesIcon, UploadIcon, UndoIcon, RedoIcon } from '../../common/icons';
import type { ToolbarsProps } from '../types/ui';

const HandIcon: React.FC<{className?: string}> = ({className}) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0"/>
    <path d="M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2"/>
    <path d="M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8"/>
    <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>
  </svg>
);

const MousePointerIcon: React.FC<{className?: string}> = ({className}) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z"/>
    <path d="M13 13l6 6"/>
  </svg>
);

// Props imported from shared types

export const Toolbars: React.FC<ToolbarsProps> = ({
  isDark,
  activeTool,
  setActiveTool,
  onAddEmptyNode,
  onUploadNode,
  showGenerationPanel,
  setShowGenerationPanel,
  showGalleryPanel,
  setShowGalleryPanel,
  historyIndex,
  historyLength,
  onUndo,
  onRedo,
  backgroundPattern,
  setBackgroundPattern,
  selectedCount,
  zoomPercent,
  onResetView,
  nodeCount,
  setViewport,
  onZoomToSelection,
}) => {
  const [showZoomMenu, setShowZoomMenu] = React.useState(false);

  // Handle keyboard shortcuts for zoom
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only handle shortcuts when no input is focused
      if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA') {
        return;
      }

      if (e.metaKey || e.ctrlKey) {
        switch (e.key) {
          case '=':
          case '+':
            e.preventDefault();
            setViewport(prev => ({ ...prev, zoom: Math.min(3, prev.zoom + 0.1) }));
            break;
          case '-':
            e.preventDefault();
            setViewport(prev => ({ ...prev, zoom: Math.max(0.1, prev.zoom - 0.1) }));
            break;
        }
      }

      if (e.shiftKey) {
        switch (e.key) {
          case '0':
            e.preventDefault();
            setViewport(prev => ({ ...prev, zoom: 1 }));
            break;
          case '1':
            e.preventDefault();
            onResetView();
            break;
          case '2':
            e.preventDefault();
            if (selectedCount > 0) {
              onZoomToSelection();
            }
            break;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setViewport, onResetView, selectedCount, onZoomToSelection]);

  // Close zoom menu when clicking outside
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (showZoomMenu) {
        const target = e.target as Element;
        if (!target.closest('.zoom-dropdown')) {
          setShowZoomMenu(false);
        }
      }
    };

    if (showZoomMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showZoomMenu]);

  return (
    <>
      <div className={`absolute top-4 left-4 z-30 w-14 border rounded-xl p-2 space-y-2 shadow-lg backdrop-blur-sm ${isDark ? 'bg-slate-900/90 border-slate-700/50' : 'bg-white/95 border-slate-300'}`}>
        <button
          onClick={() => setActiveTool('select')}
          className={`w-full aspect-square rounded-lg flex items-center justify-center transition-all ${
            activeTool === 'select' ? 'bg-indigo-600 text-white shadow-lg' : isDark ? 'bg-slate-800/50 text-slate-400 hover:bg-slate-700/50 hover:text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
          }`}
          title="Select (V)"
        >
          <MousePointerIcon className="w-5 h-5" />
        </button>
        <button
          onClick={() => setActiveTool('hand')}
          className={`w-full aspect-square rounded-lg flex items-center justify-center transition-all ${
            activeTool === 'hand' ? 'bg-indigo-600 text-white shadow-lg' : isDark ? 'bg-slate-800/50 text-slate-400 hover:bg-slate-700/50 hover:text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
          }`}
          title="Hand (H / Space)"
        >
          <HandIcon className="w-5 h-5" />
        </button>
        <div className={`h-px my-2 ${isDark ? 'bg-slate-700/50' : 'bg-slate-300'}`} />
        <button
          onClick={onAddEmptyNode}
          className={`w-full aspect-square rounded-lg flex items-center justify-center transition-all hover:bg-indigo-600 hover:text-white ${isDark ? 'bg-slate-800/50 text-slate-400' : 'bg-slate-100 text-slate-600'}`}
          title="Add Empty Node"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <line x1="12" y1="8" x2="12" y2="16" />
            <line x1="8" y1="12" x2="16" y2="12" />
          </svg>
        </button>
        <label htmlFor="upload-node" className={`w-full aspect-square rounded-lg flex items-center justify-center transition-all cursor-pointer ${isDark ? 'bg-slate-800/50 text-slate-400 hover:bg-slate-700/50 hover:text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'}`} title="Upload Image Node">
          <UploadIcon className="w-5 h-5" />
          <input id="upload-node" type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onUploadNode(e.target.files[0])} />
        </label>
        <div className={`h-px my-2 ${isDark ? 'bg-slate-700/50' : 'bg-slate-300'}`} />
        <button
          onClick={() => setShowGenerationPanel(!showGenerationPanel)}
          className={`w-full aspect-square rounded-lg flex items-center justify-center transition-all ${showGenerationPanel ? 'bg-purple-600 text-white shadow-lg' : isDark ? 'bg-slate-800/50 text-slate-400 hover:bg-purple-600 hover:text-white' : 'bg-slate-100 text-slate-600 hover:bg-purple-600 hover:text-white'}`}
          title="AI Generation Panel"
        >
          <SparklesIcon className="w-5 h-5" />
        </button>
        <button
          onClick={() => setShowGalleryPanel(!showGalleryPanel)}
          className={`w-full aspect-square rounded-lg flex items-center justify-center transition-all ${showGalleryPanel ? 'bg-purple-600 text-white shadow-lg' : isDark ? 'bg-slate-800/50 text-slate-400 hover:bg-purple-600 hover:text-white' : 'bg-slate-100 text-slate-600 hover:bg-purple-600 hover:text-white'}`}
          title="Generated Images Gallery"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
            <circle cx="8.5" cy="8.5" r="1.5"/>
            <polyline points="21,15 16,10 5,21"/>
          </svg>
        </button>
      </div>

      <div className={`absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 backdrop-blur-sm border rounded-lg p-2 shadow-lg ${isDark ? 'bg-slate-900/90 border-slate-700/50' : 'bg-white/95 border-slate-300'}`}>
        {/* Grid view controls */}
        <button onClick={() => setBackgroundPattern('dots')} className={`p-2 rounded-md transition-all ${backgroundPattern === 'dots' ? 'bg-indigo-600 text-white shadow-md' : isDark ? 'text-slate-300 hover:text-white hover:bg-slate-700/50' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'}`} title="Dot View">
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="5" cy="5" r="1.5" />
            <circle cx="12" cy="5" r="1.5" />
            <circle cx="19" cy="5" r="1.5" />
            <circle cx="5" cy="12" r="1.5" />
            <circle cx="12" cy="12" r="1.5" />
            <circle cx="19" cy="12" r="1.5" />
            <circle cx="5" cy="19" r="1.5" />
            <circle cx="12" cy="19" r="1.5" />
            <circle cx="19" cy="19" r="1.5" />
          </svg>
        </button>
        <button onClick={() => setBackgroundPattern('plain')} className={`p-2 rounded-md transition-all ${backgroundPattern === 'plain' ? 'bg-indigo-600 text-white shadow-md' : isDark ? 'text-slate-300 hover:text-white hover:bg-slate-700/50' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'}`} title="Plain View">
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="2" />
          </svg>
        </button>
        {selectedCount > 0 && (
          <div className="px-3 py-1 bg-indigo-600/20 border border-indigo-500/30 rounded-md text-sm text-indigo-300 font-medium">
            {selectedCount} selected
          </div>
        )}
        <div className={`w-px h-6 ${isDark ? 'bg-slate-700/50' : 'bg-slate-300'}`} />
        <button onClick={onResetView} className={`px-3 py-1 text-xs rounded-md transition-all ${isDark ? 'text-slate-300 hover:text-white hover:bg-slate-700/50' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'}`} title="Reset View">Reset</button>
        <div className={`w-px h-6 ${isDark ? 'bg-slate-700/50' : 'bg-slate-300'}`} />
        <span className={`text-xs px-2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{nodeCount} node{nodeCount !== 1 ? 's' : ''}</span>
      </div>

      {/* Compact Zoom and Undo/Redo Toolbar - Bottom Left */}
      <div className={`absolute bottom-4 left-4 z-30 flex items-center gap-2 backdrop-blur-sm border rounded-lg p-2 shadow-lg ${isDark ? 'bg-slate-900/90 border-slate-700/50' : 'bg-white/95 border-slate-300'}`}>
        {/* Zoom Dropdown */}
        <div className="relative zoom-dropdown">
          <button 
            onClick={() => setShowZoomMenu(!showZoomMenu)}
            className={`px-3 py-2 rounded-md transition-all flex items-center gap-2 ${isDark ? 'text-slate-300 hover:text-white hover:bg-slate-700/50' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'}`}
            title="Zoom Options"
          >
            <span className={`text-sm font-mono ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{zoomPercent}%</span>
            <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>
          
          {/* Zoom Menu */}
          {showZoomMenu && (
            <div className={`absolute bottom-full left-0 mb-2 w-48 rounded-lg shadow-lg border backdrop-blur-sm ${isDark ? 'bg-slate-800/95 border-slate-700/50' : 'bg-white/95 border-slate-300'}`}>
              <div className="py-1">
                <button 
                  onClick={() => {
                    setViewport(prev => ({ ...prev, zoom: Math.min(3, prev.zoom + 0.1) }));
                    setShowZoomMenu(false);
                  }}
                  className={`w-full px-4 py-2 text-left text-sm flex justify-between items-center hover:bg-slate-100 dark:hover:bg-slate-700/50 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}
                >
                  <span>Zoom in</span>
                  <span className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>⌘ =</span>
                </button>
                <button 
                  onClick={() => {
                    setViewport(prev => ({ ...prev, zoom: Math.max(0.1, prev.zoom - 0.1) }));
                    setShowZoomMenu(false);
                  }}
                  className={`w-full px-4 py-2 text-left text-sm flex justify-between items-center hover:bg-slate-100 dark:hover:bg-slate-700/50 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}
                >
                  <span>Zoom out</span>
                  <span className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>⌘ -</span>
                </button>
                <button 
                  onClick={() => {
                    setViewport(prev => ({ ...prev, zoom: 1 }));
                    setShowZoomMenu(false);
                  }}
                  className={`w-full px-4 py-2 text-left text-sm flex justify-between items-center hover:bg-slate-100 dark:hover:bg-slate-700/50 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}
                >
                  <span>Zoom to 100%</span>
                  <span className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>⇧ 0</span>
                </button>
                <button 
                  onClick={() => {
                    onResetView();
                    setShowZoomMenu(false);
                  }}
                  className={`w-full px-4 py-2 text-left text-sm flex justify-between items-center hover:bg-slate-100 dark:hover:bg-slate-700/50 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}
                >
                  <span>Zoom to fit</span>
                  <span className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>⇧ 1</span>
                </button>
                <button 
                  onClick={() => {
                    if (selectedCount > 0) {
                      onZoomToSelection();
                      setShowZoomMenu(false);
                    }
                  }}
                  disabled={selectedCount === 0}
                  className={`w-full px-4 py-2 text-left text-sm flex justify-between items-center hover:bg-slate-100 dark:hover:bg-slate-700/50 disabled:opacity-50 disabled:cursor-not-allowed ${isDark ? 'text-slate-300' : 'text-slate-700'}`}
                >
                  <span>Zoom to selection</span>
                  <span className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>⇧ 2</span>
                </button>
              </div>
            </div>
          )}
        </div>
        
        <div className={`h-6 w-px mx-1 ${isDark ? 'bg-slate-700/50' : 'bg-slate-300'}`} />
        
        <button 
          onClick={onUndo} 
          disabled={historyIndex <= 0}
          className={`p-2 rounded-md transition-all disabled:opacity-30 ${isDark ? 'text-slate-300 hover:text-white hover:bg-slate-700/50' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'}`}
          title="Undo (Ctrl+Z)"
        >
          <UndoIcon className="w-4 h-4" />
        </button>
        <button 
          onClick={onRedo} 
          disabled={historyIndex >= historyLength - 1}
          className={`p-2 rounded-md transition-all disabled:opacity-30 ${isDark ? 'text-slate-300 hover:text-white hover:bg-slate-700/50' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'}`}
          title="Redo (Ctrl+Shift+Z)"
        >
          <RedoIcon className="w-4 h-4" />
        </button>
      </div>
    </>
  );
};

export default Toolbars;


