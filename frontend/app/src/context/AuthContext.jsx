import { createContext, useState, useContext, useEffect } from 'react';
// import axios from 'axios'; // Uncomment this for the actual implementation

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Check if there's a token in localStorage on initial load
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      // In a real app, you would validate the token here
      // For now, mock the user data that would come from the backend
      setUser({ 
        username: 'user',
        fullName: 'John Doe',
        email: 'john.doe@example.com'
      });
    }
    setLoading(false);
  }, []);

  const login = async (username, password) => {
    // Mock authentication
    if (username === 'user' && password === 'pass') {
      const mockToken = 'mock-jwt-token';
      localStorage.setItem('token', mockToken);
      setUser({ 
        username,
        fullName: 'John Doe',
        email: 'john.doe@example.com'
      });
      return true;
    }
    
    /* 
    // ACTUAL API IMPLEMENTATION:
    try {
      // Create form data according to the backend's expected format
      const formData = new FormData();
      formData.append('username', username);
      formData.append('password', password);
      
      // Call the backend token endpoint
      const response = await axios.post('/token', formData, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        }
      });
      
      // Extract token and user info from response
      const { access_token, token_type, user_info } = response.data;
      
      // Store the token
      const token = `${token_type} ${access_token}`;
      localStorage.setItem('token', token);
      
      // Set user state with info from the backend
      setUser({
        username: user_info.username,
        fullName: user_info.full_name,
        email: user_info.email
      });
      
      return true;
    } catch (error) {
      console.error('Login failed:', error);
      return false;
    }
    */
    
    return false;
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  const value = {
    user,
    loading,
    login,
    logout,
    isAuthenticated: !!user,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
} 