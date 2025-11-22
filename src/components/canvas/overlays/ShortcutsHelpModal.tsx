import React from 'react';

interface ShortcutsHelpModalProps {
  isOpen: boolean;
  isDark: boolean;
  onClose: () => void;
}

interface ShortcutGroup {
  title: string;
  shortcuts: Array<{
    keys: string[];
    description: string;
  }>;
}

export const ShortcutsHelpModal: React.FC<ShortcutsHelpModalProps> = ({ isOpen, isDark, onClose }) => {
  if (!isOpen) return null;

  const shortcutGroups: ShortcutGroup[] = [
    {
      title: 'Tools',
      shortcuts: [
        { keys: ['V'], description: 'Select tool' },
        { keys: ['H'], description: 'Hand tool (pan)' },
        { keys: ['Space'], description: 'Hand tool (hold)' },
      ]
    },
    {
      title: 'Selection',
      shortcuts: [
        { keys: ['⌘', 'A'], description: 'Select all' },
        { keys: ['⌘', 'C'], description: 'Copy selection' },
        { keys: ['⌘', 'V'], description: 'Paste' },
        { keys: ['⌘', 'D'], description: 'Duplicate selection' },
        { keys: ['Shift', 'Click'], description: 'Add to selection' },
        { keys: ['Delete'], description: 'Delete selection' },
      ]
    },
    {
      title: 'View',
      shortcuts: [
        { keys: ['⌘', '+'], description: 'Zoom in' },
        { keys: ['⌘', '−'], description: 'Zoom out' },
        { keys: ['Shift', 'F'], description: 'Fit to screen' },
        { keys: ['Shift', 'S'], description: 'Zoom to selection' },
        { keys: ['Scroll'], description: 'Zoom at cursor' },
      ]
    },
    {
      title: 'History',
      shortcuts: [
        { keys: ['⌘', 'Z'], description: 'Undo' },
        { keys: ['⌘', 'Shift', 'Z'], description: 'Redo' },
      ]
    },
    {
      title: 'Help',
      shortcuts: [
        { keys: ['?'], description: 'Show keyboard shortcuts' },
        { keys: ['Esc'], description: 'Close modals' },
      ]
    }
  ];

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div
          className={`relative w-full max-w-3xl max-h-[80vh] overflow-y-auto rounded-xl shadow-2xl border ${
            isDark
              ? 'bg-slate-900 border-slate-700'
              : 'bg-white border-slate-200'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div
            className={`sticky top-0 z-10 px-6 py-4 border-b backdrop-blur-sm ${
              isDark
                ? 'bg-slate-900/95 border-slate-700'
                : 'bg-white/95 border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <h2
                className={`text-2xl font-semibold ${
                  isDark ? 'text-slate-100' : 'text-slate-900'
                }`}
              >
                Keyboard Shortcuts
              </h2>
              <button
                onClick={onClose}
                className={`p-2 rounded-lg transition-colors ${
                  isDark
                    ? 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'
                    : 'hover:bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
                aria-label="Close"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="px-6 py-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {shortcutGroups.map((group) => (
                <div key={group.title}>
                  <h3
                    className={`text-sm font-semibold uppercase tracking-wide mb-3 ${
                      isDark ? 'text-slate-400' : 'text-slate-600'
                    }`}
                  >
                    {group.title}
                  </h3>
                  <div className="space-y-2">
                    {group.shortcuts.map((shortcut, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between gap-4"
                      >
                        <span
                          className={`text-sm ${
                            isDark ? 'text-slate-300' : 'text-slate-700'
                          }`}
                        >
                          {shortcut.description}
                        </span>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          {shortcut.keys.map((key, keyIndex) => (
                            <React.Fragment key={keyIndex}>
                              <kbd
                                className={`px-2 py-1 text-xs font-mono rounded border shadow-sm ${
                                  isDark
                                    ? 'bg-slate-800 border-slate-700 text-slate-300'
                                    : 'bg-slate-100 border-slate-300 text-slate-700'
                                }`}
                              >
                                {key}
                              </kbd>
                              {keyIndex < shortcut.keys.length - 1 && (
                                <span
                                  className={`text-xs ${
                                    isDark ? 'text-slate-500' : 'text-slate-400'
                                  }`}
                                >
                                  +
                                </span>
                              )}
                            </React.Fragment>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Footer tip */}
            <div
              className={`mt-8 pt-6 border-t ${
                isDark ? 'border-slate-700' : 'border-slate-200'
              }`}
            >
              <p
                className={`text-sm ${
                  isDark ? 'text-slate-400' : 'text-slate-600'
                }`}
              >
                <span className="font-medium">Tip:</span> On Windows, use{' '}
                <kbd
                  className={`px-1.5 py-0.5 text-xs font-mono rounded border ${
                    isDark
                      ? 'bg-slate-800 border-slate-700 text-slate-300'
                      : 'bg-slate-100 border-slate-300 text-slate-700'
                  }`}
                >
                  Ctrl
                </kbd>{' '}
                instead of{' '}
                <kbd
                  className={`px-1.5 py-0.5 text-xs font-mono rounded border ${
                    isDark
                      ? 'bg-slate-800 border-slate-700 text-slate-300'
                      : 'bg-slate-100 border-slate-300 text-slate-700'
                  }`}
                >
                  ⌘
                </kbd>
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default ShortcutsHelpModal;
