import { useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation, useBeforeUnload } from 'react-router-dom';

/**
 * A simpler hook that provides unsaved changes warnings
 * 
 * @param {boolean} hasUnsavedChanges Whether there are unsaved changes
 * @param {string} message The message to show in the confirmation dialog
 */
export function useUnsavedChangesWarning(hasUnsavedChanges, message = "You have unsaved changes. Are you sure you want to leave?") {
  const navigate = useNavigate();
  const location = useLocation();
  const prevLocationRef = useRef(location);
  
  // Handle browser close/refresh
  useBeforeUnload(
    useCallback((event) => {
      if (hasUnsavedChanges) {
        event.preventDefault();
        return message;
      }
    }, [hasUnsavedChanges, message])
  );
  
  // Handle link clicks
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    
    const handleClick = (e) => {
      // Find the closest anchor tag
      const link = e.target.closest('a');
      if (!link) return;
      
      // Get the href attribute
      const href = link.getAttribute('href');
      
      // Only handle internal links
      if (!href || !href.startsWith('/')) return;
      
      // Prevent the default navigation
      e.preventDefault();
      
      // Ask for confirmation
      if (window.confirm(message)) {
        navigate(href);
      }
    };
    
    document.addEventListener('click', handleClick);
    
    return () => {
      document.removeEventListener('click', handleClick);
    };
  }, [hasUnsavedChanges, message, navigate]);
  
  // Handle the back/forward browser buttons
  useEffect(() => {
    // Skip if no unsaved changes
    if (!hasUnsavedChanges) {
      prevLocationRef.current = location;
      return;
    }
    
    // If location changed (e.g., via browser back/forward buttons)
    if (
      location !== prevLocationRef.current &&
      location.pathname !== prevLocationRef.current.pathname
    ) {
      const confirmed = window.confirm(message);
      
      if (!confirmed) {
        // Go back to where we were
        navigate(prevLocationRef.current.pathname, { replace: true });
      } else {
        // Update reference if confirmed
        prevLocationRef.current = location;
      }
    }
  }, [location, hasUnsavedChanges, message, navigate]);
  
  // Update location reference when not blocking
  useEffect(() => {
    if (!hasUnsavedChanges) {
      prevLocationRef.current = location;
    }
  }, [location, hasUnsavedChanges]);
  
  // Custom navigation function with confirmation
  const navigateWithWarning = useCallback((to) => {
    if (hasUnsavedChanges) {
      if (window.confirm(message)) {
        navigate(to);
      }
    } else {
      navigate(to);
    }
  }, [hasUnsavedChanges, message, navigate]);
  
  return { navigateWithWarning };
} 