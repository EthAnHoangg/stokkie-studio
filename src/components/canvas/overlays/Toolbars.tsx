import React from 'react';
import { Tooltip } from '../../common/ui/Tooltip';
import { SparklesDiamondIcon, UploadIcon, UndoIcon, RedoIcon } from '../../common/icons';
import type { ToolbarsProps } from '../types/ui';

const HandIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0" />
    <path d="M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2" />
    <path d="M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8" />
    <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
  </svg>
);

const MousePointerIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z" />
    <path d="M13 13l6 6" />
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
  // Collaboration props
  isCollaborationEnabled = false,
  isAuthenticated = false,
  onShare,
  onToggleComments,
  onToggleVersionHistory,
  onSaveVersion,
  unresolvedCommentCount = 0,
  connectedUserCount = 0,
  remoteUsers = [],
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
          case 'F':
            e.preventDefault();
            onResetView();
            break;
          case 'S':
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
      <div className={`absolute bottom-6 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 backdrop-blur-xl border rounded-2xl p-2 shadow-2xl shadow-indigo-500/10 transition-all duration-300 ${isDark ? 'bg-slate-900/60 border-slate-700/50' : 'bg-white/80 border-slate-200/60'}`}>
        {/* Tool selection - Moved to front */}
        <Tooltip label="Select (V)">
          <button
            onClick={() => setActiveTool('select')}
            className={`p-2.5 rounded-xl transition-all duration-200 ${activeTool === 'select'
              ? 'bg-gradient-to-br from-indigo-500 to-indigo-600 text-white shadow-lg shadow-indigo-500/25 scale-105'
              : isDark
                ? 'text-slate-400 hover:text-white hover:bg-white/5'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
              }`}
          >
            <MousePointerIcon className="w-4 h-4" />
          </button>
        </Tooltip>
        <Tooltip label="Hand (H / Space)">
          <button
            onClick={() => setActiveTool('hand')}
            className={`p-2.5 rounded-xl transition-all duration-200 ${activeTool === 'hand'
              ? 'bg-gradient-to-br from-indigo-500 to-indigo-600 text-white shadow-lg shadow-indigo-500/25 scale-105'
              : isDark
                ? 'text-slate-400 hover:text-white hover:bg-white/5'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
              }`}
          >
            <HandIcon className="w-4 h-4" />
          </button>
        </Tooltip>
        <div className={`h-8 w-px mx-1 ${isDark ? 'bg-white/10' : 'bg-slate-200'}`} />
        {/* Main tools - Increased size */}
        <Tooltip label="Add Empty Node">
          <button
            onClick={onAddEmptyNode}
            className={`p-2.5 rounded-xl transition-all duration-200 ${isDark ? 'text-slate-400 hover:text-white hover:bg-white/5' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'}`}
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <line x1="12" y1="8" x2="12" y2="16" />
              <line x1="8" y1="12" x2="16" y2="12" />
            </svg>
          </button>
        </Tooltip>
        <Tooltip label="Upload Image Node">
          <label htmlFor="upload-node" className={`p-2.5 rounded-xl transition-all duration-200 cursor-pointer ${isDark ? 'text-slate-400 hover:text-white hover:bg-white/5' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'}`}>
            <UploadIcon className="w-5 h-5" />
            <input id="upload-node" type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onUploadNode(e.target.files[0])} />
          </label>
        </Tooltip>
        <Tooltip label="AI Generation Panel">
          <button
            onClick={() => setShowGenerationPanel(!showGenerationPanel)}
            className={`p-2.5 rounded-xl transition-all duration-200 ${showGenerationPanel ? 'bg-gradient-to-br from-purple-500 to-pink-500 text-white shadow-lg shadow-purple-500/25 scale-105' : isDark ? 'text-slate-400 hover:text-white hover:bg-white/5' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'}`}
          >
            <SparklesDiamondIcon className="w-5 h-5" />
          </button>
        </Tooltip>
        <Tooltip label="Generated Images Gallery">
          <button
            onClick={() => setShowGalleryPanel(!showGalleryPanel)}
            className={`p-2.5 rounded-xl transition-all duration-200 ${showGalleryPanel ? 'bg-gradient-to-br from-purple-500 to-pink-500 text-white shadow-lg shadow-purple-500/25 scale-105' : isDark ? 'text-slate-400 hover:text-white hover:bg-white/5' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'}`}
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21,15 16,10 5,21" />
            </svg>
          </button>
        </Tooltip>
        {selectedCount > 0 && (
          <div className="px-3 py-1.5 bg-indigo-500/10 border border-indigo-500/20 rounded-lg text-xs text-indigo-400 font-semibold tracking-wide">
            {selectedCount} SELECTED
          </div>
        )}
        <div className={`w-px h-8 ${isDark ? 'bg-white/10' : 'bg-slate-200'}`} />
        <Tooltip label="Reset View (Shift+F)"><button onClick={onResetView} className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all duration-200 ${isDark ? 'text-slate-400 hover:text-white hover:bg-white/5' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'}`}>Reset</button></Tooltip>
        <div className={`w-px h-8 ${isDark ? 'bg-white/10' : 'bg-slate-200'}`} />
        <span className={`text-[10px] font-medium tracking-wider px-2 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>{nodeCount} NODE{nodeCount !== 1 ? 'S' : ''}</span>
      </div>

      {/* Collaboration Toolbar - Top Right */}
      {
        isCollaborationEnabled && isAuthenticated && (
          <div className={`absolute top-4 right-4 z-30 flex items-center gap-2 backdrop-blur-sm border rounded-lg p-2 shadow-lg ${isDark ? 'bg-slate-900/90 border-slate-700/50' : 'bg-white/95 border-slate-300'}`}>
            {/* Connected Users Avatars */}
            {remoteUsers.length > 0 && (
              <>
                <div className="flex -space-x-2">
                  {remoteUsers.slice(0, 3).map((user) => (
                    <Tooltip key={user.id} label={user.name}>
                      <div
                        className="w-8 h-8 rounded-full border-2 border-white flex items-center justify-center text-white text-xs font-bold"
                        style={{ backgroundColor: user.color }}
                      >
                        {user.name.charAt(0).toUpperCase()}
                      </div>
                    </Tooltip>
                  ))}
                  {remoteUsers.length > 3 && (
                    <div className={`w-8 h-8 rounded-full border-2 border-white flex items-center justify-center text-xs font-medium ${isDark ? 'bg-slate-700 text-slate-300' : 'bg-slate-200 text-slate-700'}`}>
                      +{remoteUsers.length - 3}
                    </div>
                  )}
                </div>
                <div className={`h-6 w-px mx-1 ${isDark ? 'bg-slate-700/50' : 'bg-slate-300'}`} />
              </>
            )}

            {/* Share Button */}
            {onShare && (
              <Tooltip label="Share Project">
                <button
                  onClick={onShare}
                  className={`p-2 rounded-md transition-all ${isDark ? 'text-slate-300 hover:text-white hover:bg-slate-700/50' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'}`}
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                  </svg>
                </button>
              </Tooltip>
            )}

            {/* Comments Button */}
            {onToggleComments && (
              <Tooltip label="Comments">
                <button
                  onClick={onToggleComments}
                  className={`p-2 rounded-md transition-all relative ${isDark ? 'text-slate-300 hover:text-white hover:bg-slate-700/50' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'}`}
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                  {unresolvedCommentCount > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-bold">
                      {unresolvedCommentCount > 9 ? '9+' : unresolvedCommentCount}
                    </span>
                  )}
                </button>
              </Tooltip>
            )}

            {/* Version History Button */}
            {onToggleVersionHistory && (
              <Tooltip label="Version History">
                <button
                  onClick={onToggleVersionHistory}
                  className={`p-2 rounded-md transition-all ${isDark ? 'text-slate-300 hover:text-white hover:bg-slate-700/50' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'}`}
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </button>
              </Tooltip>
            )}

            {/* Save Version Button */}
            {onSaveVersion && (
              <Tooltip label="Save Version (Ctrl/Cmd+S)">
                <button
                  onClick={onSaveVersion}
                  className={`p-2 rounded-md transition-all ${isDark ? 'text-slate-300 hover:text-white hover:bg-green-600/50' : 'text-slate-700 hover:text-slate-900 hover:bg-green-200'}`}
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                  </svg>
                </button>
              </Tooltip>
            )}
          </div>
        )
      }


      {/* Compact Zoom and Undo/Redo Toolbar - Bottom Left */}
      <div className={`absolute bottom-6 left-6 z-30 flex items-center gap-2 backdrop-blur-xl border rounded-2xl p-2 shadow-2xl shadow-indigo-500/10 transition-all duration-300 ${isDark ? 'bg-slate-900/60 border-slate-700/50' : 'bg-white/80 border-slate-200/60'}`}>
        {/* Zoom Dropdown */}
        <div className="relative zoom-dropdown">
          <Tooltip label="Zoom Options">
            <button
              onClick={() => setShowZoomMenu(!showZoomMenu)}
              className={`px-3 py-2 rounded-xl transition-all duration-200 flex items-center gap-2 ${isDark ? 'text-slate-400 hover:text-white hover:bg-white/5' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'}`}
            >
              <span className={`text-sm font-mono ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{zoomPercent}%</span>
              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>
          </Tooltip>

          {/* Zoom Menu */}
          {showZoomMenu && (
            <div className={`absolute bottom-full left-0 mb-3 w-72 rounded-2xl shadow-2xl border backdrop-blur-xl overflow-hidden ${isDark ? 'bg-slate-900/90 border-slate-700/50' : 'bg-white/90 border-slate-200/60'}`}>
              {/* Zoom Slider */}
              <div className="px-4 pt-4 pb-2">
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Zoom Level</span>
                  <span className={`text-xs font-mono ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{zoomPercent}%</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="300"
                  value={zoomPercent}
                  onChange={(e) => setViewport(prev => ({ ...prev, zoom: parseInt(e.target.value) / 100 }))}
                  className={`w-full h-2 rounded-lg appearance-none cursor-pointer ${isDark ? 'bg-slate-700' : 'bg-slate-200'
                    }`}
                  style={{
                    background: isDark
                      ? `linear-gradient(to right, #6366f1 0%, #6366f1 ${((zoomPercent - 10) / 290) * 100}%, #334155 ${((zoomPercent - 10) / 290) * 100}%, #334155 100%)`
                      : `linear-gradient(to right, #6366f1 0%, #6366f1 ${((zoomPercent - 10) / 290) * 100}%, #e2e8f0 ${((zoomPercent - 10) / 290) * 100}%, #e2e8f0 100%)`
                  }}
                />

                {/* Preset Zoom Levels */}
                <div className="flex items-center gap-1 mt-3">
                  {[25, 50, 100, 200].map((preset) => (
                    <button
                      key={preset}
                      onClick={() => {
                        setViewport(prev => ({ ...prev, zoom: preset / 100 }));
                      }}
                      className={`flex-1 px-2 py-1 text-xs rounded transition-colors ${zoomPercent === preset
                          ? 'bg-indigo-600 text-white'
                          : isDark
                            ? 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                    >
                      {preset}%
                    </button>
                  ))}
                </div>
              </div>

              <div className={`h-px my-2 ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`} />

              {/* Quick Actions */}
              <div className="py-1">
                <button
                  onClick={() => {
                    setViewport(prev => ({ ...prev, zoom: Math.min(3, prev.zoom + 0.1) }));
                  }}
                  className={`w-full px-4 py-2 text-left text-sm flex justify-between items-center hover:bg-slate-100 dark:hover:bg-slate-700/50 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}
                >
                  <span>Zoom in</span>
                  <span className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>⌘ =</span>
                </button>
                <button
                  onClick={() => {
                    setViewport(prev => ({ ...prev, zoom: Math.max(0.1, prev.zoom - 0.1) }));
                  }}
                  className={`w-full px-4 py-2 text-left text-sm flex justify-between items-center hover:bg-slate-100 dark:hover:bg-slate-700/50 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}
                >
                  <span>Zoom out</span>
                  <span className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>⌘ -</span>
                </button>
                <button
                  onClick={() => {
                    onResetView();
                    setShowZoomMenu(false);
                  }}
                  className={`w-full px-4 py-2 text-left text-sm flex justify-between items-center hover:bg-slate-100 dark:hover:bg-slate-700/50 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}
                >
                  <span>Zoom to fit</span>
                  <span className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>⇧ F</span>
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
                  <span className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>⇧ S</span>
                </button>
              </div>
            </div>
          )}
        </div>



        <div className={`h-8 w-px mx-1 ${isDark ? 'bg-white/10' : 'bg-slate-200'}`} />

        <Tooltip label="Undo (Ctrl/Cmd+Z)"><button
          onClick={onUndo}
          disabled={historyIndex <= 0}
          className={`p-2.5 rounded-xl transition-all duration-200 disabled:opacity-30 ${isDark ? 'text-slate-400 hover:text-white hover:bg-white/5' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'}`}
        >
          <UndoIcon className="w-4 h-4" />
        </button></Tooltip>
        <Tooltip label="Redo (Ctrl/Cmd+Shift+Z)"><button
          onClick={onRedo}
          disabled={historyIndex >= historyLength - 1}
          className={`p-2.5 rounded-xl transition-all duration-200 disabled:opacity-30 ${isDark ? 'text-slate-400 hover:text-white hover:bg-white/5' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'}`}
        >
          <RedoIcon className="w-4 h-4" />
        </button></Tooltip>
      </div>
    </>
  );
};

export default Toolbars;


