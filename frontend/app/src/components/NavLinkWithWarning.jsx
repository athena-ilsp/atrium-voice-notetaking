import { useState, useEffect, useContext, createContext, useCallback } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';

// Create a context to track forms with unsaved changes
const UnsavedChangesContext = createContext({
  formsWithUnsavedChanges: {},
  registerForm: () => {},
  unregisterForm: () => {},
  hasUnsavedChanges: () => false,
});

// Provider to track forms with unsaved changes
export function UnsavedChangesProvider({ children }) {
  const [formsWithUnsavedChanges, setFormsWithUnsavedChanges] = useState({});
  const location = useLocation();
  
  // Debug log
  useEffect(() => {
    console.log('Current location:', location.pathname);
    console.log('Forms with unsaved changes:', formsWithUnsavedChanges);
  }, [location.pathname, formsWithUnsavedChanges]);
  
  const registerForm = useCallback((formId, hasUnsavedChanges) => {
    setFormsWithUnsavedChanges(prev => ({
      ...prev,
      [formId]: hasUnsavedChanges
    }));
  }, []);
  
  const unregisterForm = useCallback((formId) => {
    setFormsWithUnsavedChanges(prev => {
      const newState = { ...prev };
      delete newState[formId];
      return newState;
    });
  }, []);
  
  const hasUnsavedChanges = useCallback(() => {
    return Object.values(formsWithUnsavedChanges).some(Boolean);
  }, [formsWithUnsavedChanges]);
  
  const contextValue = {
    formsWithUnsavedChanges,
    registerForm,
    unregisterForm,
    hasUnsavedChanges
  };
  
  return (
    <UnsavedChangesContext.Provider value={contextValue}>
      {children}
    </UnsavedChangesContext.Provider>
  );
}

// Hook to register a form with the context
export function useRegisterUnsavedChanges(formId, hasChanges) {
  const { registerForm, unregisterForm } = useContext(UnsavedChangesContext);
  
  useEffect(() => {
    registerForm(formId, hasChanges);
    return () => unregisterForm(formId);
  }, [formId, hasChanges, registerForm, unregisterForm]);
}

// Custom NavLink component that checks for unsaved changes
export default function NavLinkWithWarning({ children, to, onClick, ...rest }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { hasUnsavedChanges } = useContext(UnsavedChangesContext);
  const [confirmNavigation, setConfirmNavigation] = useState(false);

  // Reset confirmation state when location changes
  useEffect(() => {
    setConfirmNavigation(false);
  }, [location]);

  // If the current location matches our target, just render a regular NavLink
  if (location.pathname === to) {
    return (
      <NavLink to={to} onClick={onClick} {...rest}>
        {children}
      </NavLink>
    );
  }

  const handleClick = (e) => {
    // If there are unsaved changes and we haven't confirmed navigation
    if (hasUnsavedChanges() && !confirmNavigation) {
      e.preventDefault();
      
      if (window.confirm('You have unsaved changes. Are you sure you want to leave?')) {
        // Instead of setting flag, navigate programmatically
        navigate(to);
      }
    } else {
      // Call the original onClick handler if provided
      if (onClick) {
        onClick(e);
      }
    }
  };

  // Render a NavLink with our custom click handler
  return (
    <NavLink to={to} onClick={handleClick} {...rest}>
      {children}
    </NavLink>
  );
} 