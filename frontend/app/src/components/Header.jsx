import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import NavLinkWithWarning from './NavLinkWithWarning';
import LogoImg from '../assets/BrandmarkWhite.png';

function Header() {
  const [isFormsOpen, setIsFormsOpen] = useState(false);
  const { user, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const toggleFormsDropdown = () => {
    setIsFormsOpen(!isFormsOpen);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="fixed top-0 left-0 right-0 bg-blue-600 text-white shadow-lg z-50">
      <nav className="container mx-auto px-4 h-16 flex items-center justify-between">
        <NavLinkWithWarning to="/" className="text-2xl font-bold hover:text-blue-100">
         {/* <img src={LogoImg} className="w-full h-auto max-h-10" alt="Atrium app"/>*/}
          <img src={LogoImg} className="w-auto h-10 object-contain" alt="Atrium app"/>
        </NavLinkWithWarning>
        <ul className="flex list-none m-0 p-0 items-center">
          {/* <li>
            <NavLinkWithWarning 
              to="/" 
              className={({ isActive }) => 
                `px-4 py-2 mx-2 rounded-md transition-colors ${
                  isActive ? 'bg-blue-700 text-white' : 'hover:bg-blue-500'
                }`
              }
              end
            >
              Home
            </NavLinkWithWarning>
          </li> */}
          
          {isAuthenticated && (
            <li className="relative">
              <button 
                onClick={toggleFormsDropdown}
                className={`px-4 py-2 mx-2 rounded-md transition-colors hover:bg-blue-500 flex items-center`}
              >
                New
                <svg 
                  className={`ml-1 w-4 h-4 transition-transform ${isFormsOpen ? 'rotate-180' : ''}`} 
                  fill="none" 
                  stroke="currentColor" 
                  viewBox="0 0 24 24" 
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path>
                </svg>
              </button>
              {isFormsOpen && (
                <div className="absolute top-full left-0 mt-1 bg-white shadow-lg rounded-md overflow-hidden w-48 z-50">
                  {/* <NavLinkWithWarning 
                    to="/form" 
                    className={({ isActive }) => 
                      `block px-4 py-2 text-gray-800 hover:bg-blue-100 ${
                        isActive ? 'bg-blue-100 font-medium' : ''
                      }`
                    }
                    onClick={() => setIsFormsOpen(false)}
                  >
                    Contact Form
                  </NavLinkWithWarning> */}
                  <NavLinkWithWarning 
                    to="/voice-form" 
                    className={({ isActive }) => 
                      `block px-4 py-2 text-gray-800 hover:bg-blue-100 ${
                        isActive ? 'bg-blue-100 font-medium' : ''
                      }`
                    }
                    onClick={() => setIsFormsOpen(false)}
                  >
                    Context sheet
                  </NavLinkWithWarning>
                </div>
              )}
            </li>
          )}
          
          {/* <li>
            <NavLinkWithWarning 
              to="/about" 
              className={({ isActive }) => 
                `px-4 py-2 mx-2 rounded-md transition-colors ${
                  isActive ? 'bg-blue-700 text-white' : 'hover:bg-blue-500'
                }`
              }
            >
              About
            </NavLinkWithWarning>
          </li> */}
          
          <li className="ml-2">
            {isAuthenticated ? (
              <div className="flex items-center">
                {/* <span className="mr-2 text-sm font-medium">Hi, {user.fullName}</span> */}
                <button
                  onClick={handleLogout}
                  className="px-4 py-2 bg-red-500 hover:bg-red-600 rounded-md transition-colors"
                >
                  Logout
                </button>
              </div>
            ) : (
              <NavLinkWithWarning
                to="/login"
                className={({ isActive }) => 
                  `px-4 py-2 bg-green-500 hover:bg-green-600 rounded-md transition-colors ${
                    isActive ? 'bg-green-600' : ''
                  }`
                }
              >
                Login
              </NavLinkWithWarning>
            )}
          </li>
        </ul>
      </nav>
    </header>
  );
}

export default Header; 