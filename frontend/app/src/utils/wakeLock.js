// Wake Lock utility for preventing screen from turning off
// Reference: https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API

// The wake lock sentinel.
let wakeLock = null;

/**
 * Request a screen wake lock
 * @returns {Promise<boolean>} True if wake lock was acquired successfully
 */
export const requestWakeLock = async () => {
  // Check if the Wake Lock API is supported
  if (!('wakeLock' in navigator)) {
    console.warn('Wake Lock API not supported in this browser');
    return false;
  }
  
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    
    wakeLock.addEventListener('release', () => {
      const wasReleased = wakeLock?.released ?? true; // Capture state before nullifying
      console.log('Screen Wake Lock released:', wasReleased);
      wakeLock = null;
    });
    
    console.log('Screen Wake Lock acquired');
    return true;
  } catch (err) {
    console.error(`Wake Lock error: ${err.name}, ${err.message}`);
    return false;
  }
};

/**
 * Release the wake lock if it exists
 */
export const releaseWakeLock = async () => {
  if (wakeLock) {
    try {
      await wakeLock.release();
      wakeLock = null;
      console.log('Wake Lock released manually');
    } catch (err) {
      console.error(`Error releasing Wake Lock: ${err.name}, ${err.message}`);
    }
  }
};

/**
 * Set up visibility change handler to reacquire wake lock when page becomes visible again
 */
export const setupWakeLockHandlers = () => {
  if (!('wakeLock' in navigator)) {
    return;
  }
  
  const handleVisibilityChange = async () => {
    if (document.visibilityState === 'visible' && !wakeLock) {
      await requestWakeLock();
    }
  };

  document.addEventListener('visibilitychange', handleVisibilityChange);
  
  // Return a cleanup function to remove the event listener
  return () => {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  };
}; 