import React, { useState, useEffect, useRef } from 'react';

interface Command {
  id: string;
  label: string;
  description: string;
  keywords: string[];
  icon: React.ReactNode;
  action: () => void;
  category: 'nodes' | 'ai' | 'view' | 'edit';
}

interface CommandPaletteProps {
  isOpen: boolean;
  isDark: boolean;
  onClose: () => void;
  commands: Command[];
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ isOpen, isDark, onClose, commands }) => {
  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Filter commands based on search
  const filteredCommands = commands.filter((cmd) => {
    const searchLower = search.toLowerCase();
    return (
      cmd.label.toLowerCase().includes(searchLower) ||
      cmd.description.toLowerCase().includes(searchLower) ||
      cmd.keywords.some((kw) => kw.toLowerCase().includes(searchLower))
    );
  });

  // Group commands by category
  const groupedCommands = filteredCommands.reduce((acc, cmd) => {
    if (!acc[cmd.category]) acc[cmd.category] = [];
    acc[cmd.category].push(cmd);
    return acc;
  }, {} as Record<string, Command[]>);

  const categoryLabels = {
    nodes: 'Nodes',
    ai: 'AI Operations',
    view: 'View',
    edit: 'Edit'
  };

  // Reset selected index when search changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [search]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(prev + 1, filteredCommands.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredCommands[selectedIndex]) {
          filteredCommands[selectedIndex].action();
          onClose();
          setSearch('');
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        setSearch('');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredCommands, selectedIndex, onClose]);

  // Scroll selected item into view
  useEffect(() => {
    if (listRef.current) {
      const selectedElement = listRef.current.querySelector(`[data-index="${selectedIndex}"]`);
      if (selectedElement) {
        selectedElement.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40"
        onClick={() => {
          onClose();
          setSearch('');
        }}
      />

      {/* Command Palette */}
      <div className="fixed top-[15%] left-1/2 -translate-x-1/2 z-50 w-full max-w-2xl px-4">
        <div
          className={`rounded-3xl shadow-2xl shadow-indigo-500/10 border overflow-hidden backdrop-blur-xl transition-all duration-300 ${isDark
              ? 'bg-slate-900/80 border-slate-700/50'
              : 'bg-white/80 border-slate-200/60'
            }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Search Input */}
          <div className={`px-6 py-4 border-b ${isDark ? 'border-white/5' : 'border-slate-100'}`}>
            <div className="flex items-center gap-3">
              <svg
                className={`w-5 h-5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.35-4.35" />
              </svg>
              <input
                ref={inputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search commands..."
                className={`flex-1 bg-transparent outline-none text-base ${isDark ? 'text-slate-100 placeholder-slate-500' : 'text-slate-900 placeholder-slate-400'
                  }`}
              />
              <kbd
                className={`px-2 py-1 text-xs font-mono font-bold rounded-lg border shadow-sm ${isDark
                    ? 'bg-slate-800 border-slate-700 text-slate-400 shadow-black/20'
                    : 'bg-white border-slate-200 text-slate-500 shadow-slate-200'
                  }`}
              >
                Esc
              </kbd>
            </div>
          </div>

          {/* Commands List */}
          <div
            ref={listRef}
            className={`max-h-96 overflow-y-auto ${isDark ? 'bg-slate-900/50' : 'bg-white/50'}`}
          >
            {filteredCommands.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  No commands found for "{search}"
                </p>
              </div>
            ) : (
              Object.entries(groupedCommands).map(([category, cmds]) => (
                <div key={category}>
                  <div
                    className={`px-6 py-2 text-xs font-bold uppercase tracking-wider ${isDark ? 'bg-slate-800/30 text-slate-500' : 'bg-slate-50/80 text-slate-500'
                      }`}
                  >
                    {categoryLabels[category as keyof typeof categoryLabels]}
                  </div>
                  {cmds.map((cmd, idx) => {
                    const globalIndex = filteredCommands.indexOf(cmd);
                    return (
                      <button
                        key={cmd.id}
                        data-index={globalIndex}
                        onClick={() => {
                          cmd.action();
                          onClose();
                          setSearch('');
                        }}
                        className={`w-full px-6 py-3 text-left flex items-center gap-4 transition-all duration-200 ${globalIndex === selectedIndex
                            ? isDark
                              ? 'bg-indigo-500/10 border-l-4 border-indigo-500'
                              : 'bg-indigo-50/80 border-l-4 border-indigo-500'
                            : isDark
                              ? 'hover:bg-white/5 border-l-4 border-transparent'
                              : 'hover:bg-slate-50 border-l-4 border-transparent'
                          }`}
                      >
                        <div className={`${globalIndex === selectedIndex ? 'text-indigo-400' : isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                          {cmd.icon}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div
                            className={`text-sm font-medium ${isDark ? 'text-slate-200' : 'text-slate-900'
                              }`}
                          >
                            {cmd.label}
                          </div>
                          <div
                            className={`text-xs truncate ${isDark ? 'text-slate-400' : 'text-slate-600'
                              }`}
                          >
                            {cmd.description}
                          </div>
                        </div>
                        {globalIndex === selectedIndex && (
                          <kbd
                            className={`px-2 py-1 text-xs font-mono font-bold rounded-lg border shadow-sm ${isDark
                                ? 'bg-slate-800 border-slate-700 text-slate-300 shadow-black/20'
                                : 'bg-white border-slate-200 text-slate-500 shadow-slate-200'
                              }`}
                          >
                            ↵
                          </kbd>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div
            className={`px-6 py-3 border-t flex items-center justify-between text-xs font-medium ${isDark
                ? 'bg-slate-900/30 border-white/5 text-slate-500'
                : 'bg-slate-50/50 border-slate-100 text-slate-500'
              }`}
          >
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1">
                <kbd className={`px-1.5 py-0.5 font-mono rounded border ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-300'}`}>↑</kbd>
                <kbd className={`px-1.5 py-0.5 font-mono rounded border ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-300'}`}>↓</kbd>
                to navigate
              </span>
              <span className="flex items-center gap-1">
                <kbd className={`px-1.5 py-0.5 font-mono rounded border ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-300'}`}>↵</kbd>
                to select
              </span>
            </div>
            <span>{filteredCommands.length} {filteredCommands.length === 1 ? 'result' : 'results'}</span>
          </div>
        </div>
      </div>
    </>
  );
};

export default CommandPalette;
