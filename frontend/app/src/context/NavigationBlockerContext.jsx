import { createContext, useContext, useState, useCallback } from 'react';
import { useEffect } from 'react';

// Create context
const NavigationBlockerContext = createContext();

export function NavigationBlockerProvider({ children }) {
  const [blockers, setBlockers] = useState({});

  // Add a blocker
  const addBlocker = useCallback((id, shouldBlock) => {
    setBlockers(prev => ({ ...prev, [id]: shouldBlock }));
  }, []);

  // Remove a blocker
  const removeBlocker = useCallback((id) => {
    setBlockers(prev => {
      const newBlockers = { ...prev };
      delete newBlockers[id];
      return newBlockers;
    });
  }, []);

  // Check if any blocker is active
  const shouldBlockNavigation = useCallback(() => {
    return Object.values(blockers).some(blocker => blocker === true);
  }, [blockers]);

  // Add beforeunload event listener for browser refresh/close
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (shouldBlockNavigation()) {
        // Standard way for modern browsers
        e.preventDefault();
        // For older browsers
        e.returnValue = '';
        return '';
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [shouldBlockNavigation]);

  // Context value
  const value = {
    addBlocker,
    removeBlocker,
    shouldBlockNavigation
  };

  return (
    <NavigationBlockerContext.Provider value={value}>
      {children}
    </NavigationBlockerContext.Provider>
  );
}

// Custom hook to use the navigation blocker
export function useNavigationBlocker(id, shouldBlock) {
  const { addBlocker, removeBlocker } = useContext(NavigationBlockerContext);

  // Set up the blocker
  useEffect(() => {
    addBlocker(id, shouldBlock);
    return () => removeBlocker(id);
  }, [id, shouldBlock, addBlocker, removeBlocker]);
}

export default NavigationBlockerContext; 