import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import LanguageDropdown from '../components/LanguageSelector';


function RegisterPage() {


  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  //const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState("en-GB"); // default

  const navigate = useNavigate();
  
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    
    try {
      const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:9500';
      const response = await fetch(`${apiBase}/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username,
          password,
          full_name: '',
          selectedLanguage,
          email,
        }),
      });
      
      const data = await response.json();
      
      if (response.ok) {
        setSuccess('Registration successful! Redirecting to login...');
        // Navigate to login after 2 seconds
        setTimeout(() => {
          navigate('/login');
        }, 2000);
      } else {
        setError(data.detail || 'Registration failed');
      }
    } catch (err) {
      setError('An error occurred during registration');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-md mx-auto bg-white rounded-lg shadow-md p-8">
        <h1 className="text-2xl font-bold mb-6 text-left">Sign up</h1>
        
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4 relative" role="alert">
            <span className="block sm:inline">{error}</span>
          </div>
        )}
        
        {success && (
          <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4 relative" role="alert">
            <span className="block sm:inline">{success}</span>
          </div>
        )}
        
        <form onSubmit={handleSubmit}>
          
          <div className="mb-4">
            {/* <label htmlFor="username" className="block text-gray-700 text-md font-semibold mb-2">
              Username*
            </label> */}
            <input
              type="text"
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md bg-blue-500 bg-opacity-0 
              focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-blue-500 bg-opacity-0 text-sm "
              placeholder="Username (required)"
            />
          </div>
          
          <div className="mb-4">
            {/* <label htmlFor="password" className="block text-gray-700 text-md font-semibold mb-2">
              Password*
            </label> */}
            <input
              type="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500  text-sm"
              required
              placeholder="Password (required)"
            />
          </div>
          
          {/*<div className="mb-4">
            <label htmlFor="fullName" className="block text-gray-700 text-md font-bold mb-2">
              Full Name*
            </label>
            <input
              type="text"
              id="fullName"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline"
              required
            />
          </div>*/}
          
          <div className="mb-4">
            {/* <label htmlFor="email" className="block text-gray-700 text-md font-semibold  mb-2">
              Email (optional)
            </label> */}
            <input
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500  text-sm"
              placeholder="Email (optional)"
              />
          </div>
           <div className="mb-6 text-start ">
            <label htmlFor="Language" className="text-gray-700 text-sm ml-1">
              Native Language (optional)
            </label>
            <LanguageDropdown value={selectedLanguage} onChange={setSelectedLanguage} // parent updates the state
         />
          </div>
           <div className="mt-4 p-3 rounded-lg bg-gray-50 text-xs text-gray-600 text-center">
             <p className="text-sm"><span> By creating an account, you acknowledge that you have read and agree to the </span> <Link to="/terms" className="hover:text-blue-600">Terms of Use</Link>.</p>
          </div>
          <div className="flex items-center justify-between ">
            <button
              type="submit"
              disabled={loading}
              className={`bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded mt-2
                          focus:outline-none focus:shadow-outline w-full ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {loading ? 'Registering...' : 'Sign up'}
            </button>
          </div>
        </form>
        
        <div className="mt-6 text-center text-sm">
          <p>Already have an account? <Link to="/login" className="text-blue-600 hover:underline">Sign in</Link></p>
        </div>
      </div>
    </div>
  );
}

export default RegisterPage; 