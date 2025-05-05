// DELETE ME

import { useEffect } from 'react';

/**
 * Navigation blocker for unsaved changes (tab close/reload only)
 * @param {boolean} shouldBlock Whether navigation should be blocked
 * @param {string} message Message to show in the confirmation dialog
 */
export function useBlocker(shouldBlock, message = 'You have unsaved changes. Are you sure you want to leave?') {
  // Block browser tab close/reload
  useEffect(() => {
    if (!shouldBlock) return;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = message;
      return message;
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [shouldBlock, message]);
} 