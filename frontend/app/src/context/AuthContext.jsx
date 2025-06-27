import { createContext, useState, useContext, useEffect } from 'react';
import ExpiryWarningModal from '../components/ExpiryWarningModal';
// import axios from 'axios'; // Uncomment this for the actual implementation

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showExpiryWarning, setShowExpiryWarning] = useState(false);

  // Helper function to check if token is expired
  const isTokenExpired = () => {
    const tokenExpiry = localStorage.getItem('token_expiry');
    // console.log('Checking token expiry:', {
    //   tokenExpiry,
    //   currentTime: new Date().getTime(),
    //   isExpired: !tokenExpiry || new Date().getTime() > parseInt(tokenExpiry)
    // });
    if (!tokenExpiry) return true;
    return new Date().getTime() > parseInt(tokenExpiry);
  };

  // Helper function to check if warning should be shown (5 minutes before expiry)
  const shouldShowWarning = () => {
    const tokenExpiry = localStorage.getItem('token_expiry');
    if (!tokenExpiry) return false;
    const warningTime = parseInt(tokenExpiry) - (5 * 60 * 1000); // 5 minutes before expiry
    const currentTime = new Date().getTime();
    return currentTime >= warningTime && currentTime < parseInt(tokenExpiry);
  };

  // Helper function to clear authentication data
  const clearAuth = () => {
    console.log('Clearing auth data - current localStorage before clear:', {
      token: localStorage.getItem('token'),
      user_info: localStorage.getItem('user_info'),
      token_expiry: localStorage.getItem('token_expiry')
    });
    localStorage.removeItem('token');
    localStorage.removeItem('user_info');
    localStorage.removeItem('token_expiry');
    setUser(null);
  };

  // Check if there's a token in localStorage on initial load
  useEffect(() => {
    const token = localStorage.getItem('token');
    // console.log('Initial token check:', {
    //   hasToken: !!token,
    //   tokenExpiry: localStorage.getItem('token_expiry'),
    //   currentTime: new Date().getTime(),
    //   isExpired: isTokenExpired()
    // });
    
    if (token) {
      // Check if token is expired
      if (isTokenExpired()) {
        console.log('Token expired on initial load, clearing...');
        clearAuth();
        setLoading(false);
        return;
      }

      // Try to get user info from localStorage
      try {
        const userInfoString = localStorage.getItem('user_info');
        if (userInfoString) {
          const userInfo = JSON.parse(userInfoString);
          setUser({
            id: userInfo.id,
            username: userInfo.username,
            fullName: userInfo.full_name,
            email: userInfo.email,
          });
        } else {
          // Fallback if no user_info in localStorage
          // setUser({ 
          //   id: 1,
          //   username: 'user',
          //   fullName: 'John Doe',
          //   email: 'john.doe@example.com'
          // });
        }
      } catch (error) {
        console.error('Error parsing user info:', error);
        // Fallback
        // setUser({ 
        //   id: 1,
        //   username: 'user',
        //   fullName: 'John Doe',
        //   email: 'john.doe@example.com'
        // });
      }
    }
    setLoading(false);
  }, []);

  // Set up interval to check token expiration and warning every minute
  useEffect(() => {
    const interval = setInterval(() => {
      if (user) {
        if (isTokenExpired()) {
          console.log('Token expired, logging out...');
          setShowExpiryWarning(false);
          clearAuth();
        } else if (shouldShowWarning() && !showExpiryWarning) {
          console.log('Showing expiry warning (5 minutes remaining)...');
          setShowExpiryWarning(true);
        }
      }
    }, 60000); // Check every minute

    return () => clearInterval(interval);
  }, [user, showExpiryWarning]);

  const login = async (username, password) => {
    // // TEMPORARY: Use a hardcoded token and user_info due to CORS issues
    // // Remove this and restore the real API call when CORS is fixed
    // const access_token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ0ZXN0IiwiZXhwIjoxNzQ2MDMwODAyfQ.ww5MTQjUMq9-1n0aXPSg5rGm-qYEv2NXpYbTr1jhtTg";
    // const token_type = "bearer";
    // const user_info = {
    //   username: "test",
    //   full_name: "Test Account",
    //   email: "test@test.gr"
    // };

    try {
      const formData = new URLSearchParams();
      formData.append('username', username);
      formData.append('password', password);
      const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:9500';
      const response = await fetch(`${apiBase}/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formData.toString(),
      });
      if (!response.ok) {
        return false;
      }
      const data = await response.json();
      const { access_token, user_info } = data;
      if (!access_token || !user_info) return false;
      
      const token = `${access_token}`;
      // Calculate expiry time (120 minutes from now, matching backend)
      const expiryTime = new Date().getTime() + (120 * 60 * 1000);
      
      console.log('Setting token_expiry:', expiryTime, 'Current time:', new Date().getTime());
      console.log('Token expiry date:', new Date(expiryTime));
      
      localStorage.setItem('token', token);
      localStorage.setItem('user_info', JSON.stringify(user_info));
      localStorage.setItem('token_expiry', expiryTime.toString());
      
      console.log('localStorage after login:', {
        token: localStorage.getItem('token'),
        user_info: localStorage.getItem('user_info'),
        token_expiry: localStorage.getItem('token_expiry')
      });
      
      setUser({
        id: user_info.id,
        username: user_info.username,
        fullName: user_info.full_name,
        email: user_info.email,
      });
      setShowExpiryWarning(false); // Clear any existing warning
      return true;
    } catch (error) {
      console.error('Login failed:', error);
      return false;
    }
    
  };

  const logout = () => {
    clearAuth();
  };

  // Function to extend session by getting a fresh token from backend
  const extendSession = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        console.error('No token found for refresh');
        clearAuth();
        return;
      }

      const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:9500';
      const response = await fetch(`${apiBase}/refresh-token`, {
        method: 'POST',
        headers: {
          'Authorization': token,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        console.error('Failed to refresh token:', response.status);
        // If refresh fails, clear auth and redirect to login
        clearAuth();
        return;
      }

      const data = await response.json();
      const { access_token, user_info } = data;
      
      if (!access_token) {
        console.error('No access token in refresh response');
        clearAuth();
        return;
      }

      // Calculate new expiry time
      const newExpiryTime = new Date().getTime() + (120 * 60 * 1000); // 120 minutes
      
      // Update localStorage with new token and expiry
      localStorage.setItem('token', access_token);
      localStorage.setItem('token_expiry', newExpiryTime.toString());
      if (user_info) {
        localStorage.setItem('user_info', JSON.stringify(user_info));
      }
      
      setShowExpiryWarning(false);
      console.log('Session refreshed successfully for 2 hours');
      
    } catch (error) {
      console.error('Error refreshing token:', error);
      // On any error, clear auth and redirect to login
      clearAuth();
    }
  };

  // Function to dismiss the warning
  const dismissWarning = () => {
    setShowExpiryWarning(false);
  };

  const value = {
    user,
    loading,
    login,
    logout,
    isAuthenticated: !!user && !isTokenExpired(),
    showExpiryWarning,
    extendSession,
    dismissWarning,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
      <ExpiryWarningModal 
        isOpen={showExpiryWarning}
        onExtend={extendSession}
        onDismiss={dismissWarning}
      />
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
} 