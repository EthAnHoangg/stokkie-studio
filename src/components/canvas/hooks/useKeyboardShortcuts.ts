import { useEffect } from 'react';

interface UseKeyboardShortcutsParams {
  onUndo: () => void;
  onRedo: () => void;
  onDeleteSelected: () => void;
  hasSelection: boolean;
  setActiveHand: (isHand: boolean) => void;
}

export function useKeyboardShortcuts({ onUndo, onRedo, onDeleteSelected, hasSelection, setActiveHand }: UseKeyboardShortcutsParams) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isTyping = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) onRedo(); else onUndo();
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
  }, [onUndo, onRedo, onDeleteSelected, hasSelection, setActiveHand]);
}

export default useKeyboardShortcuts;


