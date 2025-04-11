import { useCallback, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

/**
 * Custom hook to block navigation when form has unsaved changes
 * Compatible with React Router v7
 * 
 * @param {boolean} shouldBlock Whether navigation should be blocked
 * @param {string} message Message to show in the confirmation dialog
 * @returns {object} Navigation helpers
 */
export function useBlocker(shouldBlock, message = 'You have unsaved changes. Are you sure you want to leave?') {
  const navigate = useNavigate();
  const location = useLocation();
  const lastLocationRef = useRef(location);
  const navigationAttemptRef = useRef(false);
  
  // Update the last location reference if no blocking is needed
  useEffect(() => {
    if (!shouldBlock) {
      lastLocationRef.current = location;
    }
  }, [location, shouldBlock]);

  // Intercept clicks on anchor tags
  useEffect(() => {
    if (!shouldBlock) return;

    const handleClick = (e) => {
      // Find closest anchor tag
      const anchor = e.target.closest('a');
      if (!anchor) return;
      
      // Get the href
      const href = anchor.getAttribute('href');
      
      // Only handle internal navigation
      if (!href || !href.startsWith('/')) return;
      
      // Prevent the default navigation
      e.preventDefault();
      
      // Ask for confirmation
      if (window.confirm(message)) {
        navigate(href);
      }
    };
    
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, [shouldBlock, message, navigate]);
  
  // Watch for URL changes
  useEffect(() => {
    if (!shouldBlock) return;
    
    // When navigation happens without our confirmNavigation function,
    // we need to intercept and handle it
    if (
      location !== lastLocationRef.current && 
      !navigationAttemptRef.current
    ) {
      // Remember the attempted location
      const attemptedLocation = location;
      
      // Immediately go back to the previous location
      window.history.pushState(null, '', lastLocationRef.current.pathname + (lastLocationRef.current.search || ''));
      
      // Force a state update to apply the URL change
      window.dispatchEvent(new PopStateEvent('popstate'));
      
      // Ask for confirmation
      setTimeout(() => {
        if (window.confirm(message)) {
          // If confirmed, navigate to the attempted location
          navigationAttemptRef.current = true;
          navigate(attemptedLocation.pathname + (attemptedLocation.search || ''));
        }
      }, 0);
    } else {
      // Reset the flag after a navigation attempt
      navigationAttemptRef.current = false;
    }
  }, [location, shouldBlock, message, navigate]);

  // Function to navigate with confirmation
  const confirmNavigation = useCallback((to) => {
    if (shouldBlock) {
      if (window.confirm(message)) {
        navigationAttemptRef.current = true;
        navigate(to);
      }
    } else {
      navigate(to);
    }
  }, [shouldBlock, message, navigate]);

  return {
    blockNavigation: shouldBlock,
    confirmNavigation
  };
} 