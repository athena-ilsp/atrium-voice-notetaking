import { createContext, useState, useContext, useEffect } from 'react';
// import axios from 'axios'; // Uncomment this for the actual implementation

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Helper function to check if token is expired
  const isTokenExpired = () => {
    const tokenExpiry = localStorage.getItem('token_expiry');
    if (!tokenExpiry) return true;
    return new Date().getTime() > parseInt(tokenExpiry);
  };

  // Helper function to clear authentication data
  const clearAuth = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user_info');
    localStorage.removeItem('token_expiry');
    setUser(null);
  };

  // Check if there's a token in localStorage on initial load
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      // Check if token is expired
      if (isTokenExpired()) {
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
          setUser({ 
            id: 1,
            username: 'user',
            fullName: 'John Doe',
            email: 'john.doe@example.com'
          });
        }
      } catch (error) {
        console.error('Error parsing user info:', error);
        // Fallback
        setUser({ 
          id: 1,
          username: 'user',
          fullName: 'John Doe',
          email: 'john.doe@example.com'
        });
      }
    }
    setLoading(false);
  }, []);

  // Set up interval to check token expiration every minute
  useEffect(() => {
    const interval = setInterval(() => {
      if (user && isTokenExpired()) {
        console.log('Token expired, logging out...');
        clearAuth();
      }
    }, 60000); // Check every minute

    return () => clearInterval(interval);
  }, [user]);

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
      const apiBase = import.meta.env.VITE_API_BASE_URL;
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
      
      localStorage.setItem('token', token);
      localStorage.setItem('user_info', JSON.stringify(user_info));
      localStorage.setItem('token_expiry', expiryTime.toString());
      
      setUser({
        id: user_info.id,
        username: user_info.username,
        fullName: user_info.full_name,
        email: user_info.email,
      });
      return true;
    } catch (error) {
      console.error('Login failed:', error);
      return false;
    }
    
  };

  const logout = () => {
    clearAuth();
  };

  const value = {
    user,
    loading,
    login,
    logout,
    isAuthenticated: !!user && !isTokenExpired(),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
} 