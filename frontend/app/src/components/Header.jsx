import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';

function Header() {
  const [isFormsOpen, setIsFormsOpen] = useState(false);

  const toggleFormsDropdown = () => {
    setIsFormsOpen(!isFormsOpen);
  };

  return (
    <header className="fixed top-0 left-0 right-0 bg-blue-600 text-white shadow-lg z-50">
      <nav className="container mx-auto px-4 h-16 flex items-center justify-between">
        <Link to="/" className="text-2xl font-bold hover:text-blue-100">Atrium</Link>
        <ul className="flex list-none m-0 p-0">
          <li>
            <NavLink 
              to="/" 
              className={({ isActive }) => 
                `px-4 py-2 mx-2 rounded-md transition-colors ${
                  isActive ? 'bg-blue-700 text-white' : 'hover:bg-blue-500'
                }`
              }
              end
            >
              Home
            </NavLink>
          </li>
          <li className="relative">
            <button 
              onClick={toggleFormsDropdown}
              className={`px-4 py-2 mx-2 rounded-md transition-colors hover:bg-blue-500 flex items-center`}
            >
              Forms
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
                <NavLink 
                  to="/form" 
                  className={({ isActive }) => 
                    `block px-4 py-2 text-gray-800 hover:bg-blue-100 ${
                      isActive ? 'bg-blue-100 font-medium' : ''
                    }`
                  }
                  onClick={() => setIsFormsOpen(false)}
                >
                  Contact Form
                </NavLink>
                <NavLink 
                  to="/voice-form" 
                  className={({ isActive }) => 
                    `block px-4 py-2 text-gray-800 hover:bg-blue-100 ${
                      isActive ? 'bg-blue-100 font-medium' : ''
                    }`
                  }
                  onClick={() => setIsFormsOpen(false)}
                >
                  Voice Controlled Form
                </NavLink>
              </div>
            )}
          </li>
          <li>
            <NavLink 
              to="/about" 
              className={({ isActive }) => 
                `px-4 py-2 mx-2 rounded-md transition-colors ${
                  isActive ? 'bg-blue-700 text-white' : 'hover:bg-blue-500'
                }`
              }
            >
              About
            </NavLink>
          </li>
        </ul>
      </nav>
    </header>
  );
}

export default Header; 