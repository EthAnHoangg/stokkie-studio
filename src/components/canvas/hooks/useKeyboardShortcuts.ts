import { useEffect } from 'react';

interface UseKeyboardShortcutsParams {
  onUndo: () => void;
  onRedo: () => void;
  onDeleteSelected: () => void;
  onCopy?: () => void;
  onPaste?: () => void;
  onDuplicate?: () => void;
  hasSelection: boolean;
  setActiveHand: (isHand: boolean) => void;
  setActiveTool?: (tool: 'hand' | 'select') => void;
  onSelectAll?: () => void;
}

export function useKeyboardShortcuts({ onUndo, onRedo, onDeleteSelected, onCopy, onPaste, onDuplicate, hasSelection, setActiveHand, setActiveTool, onSelectAll }: UseKeyboardShortcutsParams) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isTyping = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) onRedo(); else onUndo();
      } else if ((e.metaKey || e.ctrlKey) && (e.key === 'c' || e.key === 'C')) {
        if (isTyping) return;
        if (hasSelection) {
          e.preventDefault();
          onCopy && onCopy();
        }
      } else if ((e.metaKey || e.ctrlKey) && (e.key === 'v' || e.key === 'V')) {
        if (isTyping) return;
        e.preventDefault();
        onPaste && onPaste();
      } else if ((e.metaKey || e.ctrlKey) && (e.key === 'd' || e.key === 'D')) {
        if (isTyping) return;
        if (hasSelection) {
          e.preventDefault();
          onDuplicate && onDuplicate();
        }
      } else if ((e.metaKey || e.ctrlKey) && (e.key === 'a' || e.key === 'A')) {
        if (isTyping) return;
        e.preventDefault();
        onSelectAll && onSelectAll();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (isTyping) return;
        if (hasSelection) {
          e.preventDefault();
          onDeleteSelected();
        }
      } else if (e.key === ' ') {
        if (isTyping) return;
        e.preventDefault();
        setActiveHand(true);
      } else if (!isTyping && (e.key === 'h' || e.key === 'H')) {
        e.preventDefault();
        setActiveHand(true);
        setActiveTool && setActiveTool('hand');
      } else if (!isTyping && (e.key === 'v' || e.key === 'V')) {
        e.preventDefault();
        setActiveHand(false);
        setActiveTool && setActiveTool('select');
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isTyping = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
      if (e.key === ' ') {
        if (isTyping) return;
        e.preventDefault();
        setActiveHand(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [onUndo, onRedo, onDeleteSelected, onCopy, onPaste, onDuplicate, hasSelection, setActiveHand, setActiveTool, onSelectAll]);
}

export default useKeyboardShortcuts;


