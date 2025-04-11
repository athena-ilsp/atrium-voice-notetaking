import { useState, useEffect, useCallback } from 'react';
import { requestWakeLock, releaseWakeLock, setupWakeLockHandlers } from '../utils/wakeLock';

/**
 * Hook to manage wake lock at the application level
 * @param {boolean} enableByDefault - Whether to enable wake lock by default
 * @returns {Object} Wake lock state and control functions
 */
const useAppWakeLock = (enableByDefault = true) => {
  const [isSupported, setIsSupported] = useState(false);
  const [isActive, setIsActive] = useState(false);
  const [hasUserInteracted, setHasUserInteracted] = useState(false);

  // Function to enable wake lock
  const enable = useCallback(async () => {
    if (!isSupported) return false;
    
    const success = await requestWakeLock();
    setIsActive(success);
    return success;
  }, [isSupported]);

  // Function to disable wake lock
  const disable = useCallback(async () => {
    if (!isSupported) return false;
    
    await releaseWakeLock();
    setIsActive(false);
    return true;
  }, [isSupported]);

  // Set up user interaction detection
  useEffect(() => {
    const handleUserInteraction = () => {
      if (!hasUserInteracted) {
        setHasUserInteracted(true);
      }
    };

    // These events indicate user interaction
    const events = ['mousedown', 'keydown', 'touchstart', 'scroll'];
    
    events.forEach(event => {
      document.addEventListener(event, handleUserInteraction, { once: true });
    });
    
    return () => {
      events.forEach(event => {
        document.removeEventListener(event, handleUserInteraction);
      });
    };
  }, [hasUserInteracted]);

  // Main effect for wake lock setup
  useEffect(() => {
    // Check if Wake Lock API is supported
    const supported = 'wakeLock' in navigator;
    setIsSupported(supported);
    
    if (!supported) return;
    
    // Set up visibility change handlers
    const cleanup = setupWakeLockHandlers();
    
    // Enable wake lock by default if requested
    if (enableByDefault && hasUserInteracted) {
      enable();
    }
    
    // Clean up when the component unmounts
    return () => {
      cleanup && cleanup();
      releaseWakeLock();
    };
  }, [enableByDefault, hasUserInteracted, enable]);

  // Effect to enable wake lock after user interaction
  useEffect(() => {
    if (hasUserInteracted && enableByDefault && isSupported && !isActive) {
      enable();
    }
  }, [hasUserInteracted, enableByDefault, isSupported, isActive, enable]);

  return {
    isSupported,
    isActive,
    enable,
    disable,
    hasUserInteracted
  };
};

export default useAppWakeLock; 