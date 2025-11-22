import React, { useRef, useEffect, useLayoutEffect, useState } from 'react';
import { PaintBrushIcon, DownloadIcon, UploadIcon, MergeIcon } from '../../common/icons';
import type { ContextMenuProps } from '../types/ui';

export const ContextMenu: React.FC<ContextMenuProps> = ({
  isDark,
  contextMenu,
  nodes,
  selectedNodeIds,
  onClose,
  onUploadToEmptyNode,
  onDeleteNode,
  onInpaint,
  onGenerateVariation,
  onGenerateMultiInputVariation,
  onGenerateAssets,
  onDeepAnalyze,
  onBatchDeepAnalyze,
  onAnalyzeMetadata,
  onCopyNode,
  onDuplicateNode,
  isAuthenticated = false,
  onAddComment,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [adjustedPosition, setAdjustedPosition] = useState<{ x: number; y: number } | null>(null);

  // Calculate adjusted position to prevent menu from going off-screen
  // Using useLayoutEffect to prevent visual flash before position adjustment
  useLayoutEffect(() => {
    if (!menuRef.current || !contextMenu) return;

    const menu = menuRef.current;
    const menuRect = menu.getBoundingClientRect();

    // If menu hasn't been measured yet, wait for next frame
    if (menuRect.width === 0 || menuRect.height === 0) {
      requestAnimationFrame(() => {
        if (menuRef.current) {
          const rect = menuRef.current.getBoundingClientRect();
          adjustPosition(rect);
        }
      });
      return;
    }

    adjustPosition(menuRect);
  }, [contextMenu]);

  const adjustPosition = (menuRect: DOMRect) => {
    if (!contextMenu) return;

    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let x = contextMenu.x;
    let y = contextMenu.y;

    // Adjust horizontal position if menu overflows right edge
    if (x + menuRect.width > viewportWidth) {
      x = viewportWidth - menuRect.width - 10; // 10px margin from edge
    }

    // Adjust vertical position if menu overflows bottom edge
    if (y + menuRect.height > viewportHeight) {
      // Try to position above the click point
      y = contextMenu.y - menuRect.height;

      // If that would go off the top, just position at bottom with margin
      if (y < 0) {
        y = viewportHeight - menuRect.height - 10; // 10px margin from bottom
      }
    }

    // Ensure menu doesn't go off left edge
    if (x < 10) {
      x = 10;
    }

    // Ensure menu doesn't go off top edge
    if (y < 10) {
      y = 10;
    }

    setAdjustedPosition({ x, y });
  };

  if (!contextMenu) return null;

  const node = nodes.find(n => n.id === contextMenu.nodeId);
  const isEmptyNode = node?.type === 'empty';

  // Check if multiple nodes with images are selected
  const selectedNodesWithImages = nodes.filter(n =>
    selectedNodeIds.includes(n.id) && n.imageData && n.type !== 'empty' && n.type !== 'analysis'
  );
  const canBatchAnalyze = selectedNodesWithImages.length > 1;
  const canMultiInputVariation = selectedNodesWithImages.length === 2;

  return (
    <>
      <div
        className="fixed inset-0 z-20"
        onClick={onClose}
      />
      <div
        ref={menuRef}
        className={`fixed z-30 rounded-lg shadow-xl overflow-hidden min-w-[200px] transition-opacity duration-75 ${
          isDark ? 'bg-slate-800 border border-slate-700' : 'bg-white border border-slate-300 shadow-2xl'
        }`}
        style={{
          left: adjustedPosition?.x ?? contextMenu.x,
          top: adjustedPosition?.y ?? contextMenu.y,
          opacity: adjustedPosition ? 1 : 0
        }}
      >
        {isEmptyNode ? (
          <>
            <div className={`px-3 py-2 border-b ${
              isDark ? 'bg-slate-700/50 border-slate-700' : 'bg-slate-100 border-slate-200'
            }`}>
              <span className={`text-xs font-semibold uppercase ${
                isDark ? 'text-slate-400' : 'text-slate-600'
              }`}>Empty Node</span>
            </div>

            <label className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors cursor-pointer ${
              isDark ? 'text-slate-200 hover:bg-slate-700' : 'text-slate-700 hover:bg-slate-100'
            }`}>
              <UploadIcon className="w-4 h-4 text-blue-400" />
              <span>Upload Image</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onUploadToEmptyNode(file);
                    onClose();
                  }
                }}
              />
            </label>

            <div className={`h-px ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`} />

            <button
              onClick={() => onDeleteNode(contextMenu.nodeId)}
              className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors ${
                isDark ? 'text-red-400 hover:bg-red-900/20' : 'text-red-600 hover:bg-red-50'
              }`}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                <line x1="10" y1="11" x2="10" y2="17"/>
                <line x1="14" y1="11" x2="14" y2="17"/>
              </svg>
              <span>Delete Node</span>
            </button>
          </>
        ) : (
          <>
            <div className={`px-3 py-2 border-b ${
              isDark ? 'bg-slate-700/50 border-slate-700' : 'bg-slate-100 border-slate-200'
            }`}>
              <span className={`text-xs font-semibold uppercase ${
                isDark ? 'text-slate-400' : 'text-slate-600'
              }`}>AI Operations</span>
            </div>

            {canBatchAnalyze && onBatchDeepAnalyze && (
              <button
                onClick={() => {
                  onBatchDeepAnalyze(selectedNodesWithImages.map(n => n.id));
                  onClose();
                }}
                className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors ${
                  isDark ? 'text-slate-200 hover:bg-slate-700 border-b border-slate-700' : 'text-slate-700 hover:bg-slate-100 border-b border-slate-200'
                }`}
              >
                <svg className={`w-4 h-4 ${isDark ? 'text-purple-400' : 'text-purple-600'}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="7" height="7"/>
                  <rect x="14" y="3" width="7" height="7"/>
                  <rect x="14" y="14" width="7" height="7"/>
                  <rect x="3" y="14" width="7" height="7"/>
                  <circle cx="12" cy="12" r="2" fill="currentColor"/>
                </svg>
                <div className="flex flex-col">
                  <span className="font-medium">Batch Deep Analysis</span>
                  <span className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Analyze {selectedNodesWithImages.length} selected images
                  </span>
                </div>
              </button>
            )}

            <button
              onClick={() => onDeepAnalyze(contextMenu.nodeId)}
              className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors ${
                isDark ? 'text-slate-200 hover:bg-slate-700' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <svg className={`w-4 h-4 ${isDark ? 'text-cyan-400' : 'text-cyan-600'}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="9"/>
                <path d="M12 7v5l3 3"/>
              </svg>
              <span>Deep Analyse</span>
            </button>

            <button
              onClick={() => onAnalyzeMetadata(contextMenu.nodeId)}
              className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors ${
                isDark ? 'text-slate-200 hover:bg-slate-700' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <svg className={`w-4 h-4 ${isDark ? 'text-sky-400' : 'text-sky-600'}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="7" height="7"/>
                <line x1="14" y1="5" x2="21" y2="5"/>
                <line x1="14" y1="9" x2="21" y2="9"/>
              </svg>
              <span>Metadata Only</span>
            </button>

            

            <button
              onClick={() => onInpaint(contextMenu.nodeId)}
              className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors ${
                isDark ? 'text-slate-200 hover:bg-slate-700' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <PaintBrushIcon className={`w-4 h-4 ${isDark ? 'text-green-400' : 'text-green-500'}`} />
              <span>Inpaint Image</span>
            </button>

            <button
              onClick={() => onGenerateVariation(contextMenu.nodeId)}
              className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors ${
                isDark ? 'text-slate-200 hover:bg-slate-700' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <svg className={`w-4 h-4 ${isDark ? 'text-indigo-400' : 'text-indigo-500'}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="5 3 19 12 5 21 5 3"/>
              </svg>
              <span>Create Variation</span>
            </button>

            {canMultiInputVariation && (
              <button
                onClick={() => {
                  // Preserve selection order by using selectedNodeIds order
                  const orderedIds = Array.from(selectedNodeIds).filter(id =>
                    selectedNodesWithImages.some(n => n.id === id)
                  );
                  onGenerateMultiInputVariation(orderedIds as [string, string]);
                  onClose();
                }}
                className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors ${
                  isDark ? 'text-slate-200 hover:bg-slate-700' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <MergeIcon className={`w-4 h-4 ${isDark ? 'text-purple-400' : 'text-purple-500'}`} />
                <span>Multi-Input Variation</span>
              </button>
            )}

            <button
              onClick={() => onGenerateAssets(contextMenu.nodeId)}
              className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors ${
                isDark ? 'text-slate-200 hover:bg-slate-700' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <svg className={`w-4 h-4 ${isDark ? 'text-teal-400' : 'text-teal-500'}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="7" height="7"/>
                <rect x="14" y="3" width="7" height="7"/>
                <rect x="14" y="14" width="7" height="7"/>
                <rect x="3" y="14" width="7" height="7"/>
              </svg>
              <span>Generate Assets</span>
            </button>

            <div className={`h-px my-1 ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`} />

            {isAuthenticated && onAddComment && (
              <button
                onClick={() => {
                  onAddComment(contextMenu.nodeId);
                  onClose();
                }}
                className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors ${
                  isDark ? 'text-slate-200 hover:bg-slate-700' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <svg className={`w-4 h-4 ${isDark ? 'text-blue-400' : 'text-blue-500'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                <span>Add Comment</span>
              </button>
            )}

            <button
              onClick={() => {
                const n = nodes.find(nn => nn.id === contextMenu.nodeId);
                if (n?.imageData) {
                  const link = document.createElement('a');
                  link.href = `data:${n.mimeType};base64,${n.imageData}`;
                  link.download = `node-${n.id}.png`;
                  link.click();
                }
                onClose();
              }}
              className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors ${
                isDark ? 'text-slate-200 hover:bg-slate-700' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <DownloadIcon className={`w-4 h-4 ${isDark ? 'text-slate-400' : 'text-slate-500'}`} />
              <span>Download</span>
            </button>

            <div className={`h-px ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`} />

            {onCopyNode && (
              <button
                onClick={() => {
                  onCopyNode(contextMenu.nodeId);
                  onClose();
                }}
                className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors ${
                  isDark ? 'text-slate-200 hover:bg-slate-700' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <svg className={`w-4 h-4 ${isDark ? 'text-slate-400' : 'text-slate-500'}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                </svg>
                <div className="flex items-center justify-between flex-1">
                  <span>Copy</span>
                  <span className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>⌘C</span>
                </div>
              </button>
            )}

            {onDuplicateNode && (
              <button
                onClick={() => {
                  onDuplicateNode(contextMenu.nodeId);
                  onClose();
                }}
                className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors ${
                  isDark ? 'text-slate-200 hover:bg-slate-700' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <svg className={`w-4 h-4 ${isDark ? 'text-slate-400' : 'text-slate-500'}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                  <line x1="15" y1="12" x2="15" y2="18"/>
                  <line x1="12" y1="15" x2="18" y2="15"/>
                </svg>
                <div className="flex items-center justify-between flex-1">
                  <span>Duplicate</span>
                  <span className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>⌘D</span>
                </div>
              </button>
            )}

            <div className={`h-px ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`} />

            <button
              onClick={() => onDeleteNode(contextMenu.nodeId)}
              className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors ${
                isDark ? 'text-red-400 hover:bg-red-900/20' : 'text-red-600 hover:bg-red-50'
              }`}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                <line x1="10" y1="11" x2="10" y2="17"/>
                <line x1="14" y1="11" x2="14" y2="17"/>
              </svg>
              <span>Delete Node</span>
            </button>
          </>
        )}
      </div>
    </>
  );
};

export default ContextMenu;


