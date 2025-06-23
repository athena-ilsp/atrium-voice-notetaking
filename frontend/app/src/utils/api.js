// API utility functions for handling authenticated requests

/**
 * Make an authenticated API request with automatic token handling
 * @param {string} url - The API endpoint URL
 * @param {object} options - Fetch options (method, headers, body, etc.)
 * @param {function} logoutCallback - Function to call when token is expired (optional)
 * @returns {Promise<Response>} - The fetch response
 */
export async function authenticatedFetch(url, options = {}, logoutCallback = null) {
  const token = localStorage.getItem('token');
  
  // Set up headers with authorization
  const headers = {
    'Authorization': token,
    //'Content-Type': 'application/json',
    ...options.headers,
  };

  // Make the request
  const response = await fetch(url, {
    ...options,
    headers,
  });

  // Handle 401 Unauthorized responses
  if (response.status === 401) {
    console.log('Received 401 Unauthorized, clearing auth data...');
    
    // Clear authentication data
    localStorage.removeItem('token');
    localStorage.removeItem('user_info');
    localStorage.removeItem('token_expiry');
    
    // Call logout callback if provided
    if (logoutCallback && typeof logoutCallback === 'function') {
      logoutCallback();
    }
    
    // Redirect to login page
    window.location.href = '/login';
    
    // Throw error to stop further processing
    throw new Error('Authentication expired');
  }

  return response;
}

/**
 * Make an authenticated API request and return JSON data
 * @param {string} url - The API endpoint URL
 * @param {object} options - Fetch options
 * @param {function} logoutCallback - Function to call when token is expired
 * @returns {Promise<any>} - The parsed JSON response
 */
export async function authenticatedFetchJson(url, options = {}, logoutCallback = null) {
  const response = await authenticatedFetch(url, options, logoutCallback);
  
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  
  return response.json();
} 