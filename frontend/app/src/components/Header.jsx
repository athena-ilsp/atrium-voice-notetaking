import React from 'react';
import { Link, useNavigate, useLocation, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import NavLinkWithWarning from './NavLinkWithWarning';
import LogoImg from '../assets/BrandmarkWhite.png';
import  InfoButton  from './InfoButton.jsx';  // Import InfoButton component

function Header({ isInfoOpen, setIsInfoOpen }) {
  const { logout, isAuthenticated } = useAuth();  // TODO: user
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Handle "New Sheet" click with unsaved changes check
  const handleNewSheetClick = (e) => {
    // Check if we're already on the new form route (no ID)
    const isOnNewForm = location.pathname === '/voice-form' && !id;
    
    if (isOnNewForm) {
      e.preventDefault(); // Prevent normal navigation
      
      // Check if there are unsaved changes by looking for the reset function
      if (window.resetVoiceForm) {
        // Check if form has unsaved data
        const hasUnsavedChanges = window.checkUnsavedChanges && window.checkUnsavedChanges();
        
        if (hasUnsavedChanges) {
          const confirmed = window.confirm('You have unsaved changes. Are you sure you want to start a new form?');
          if (confirmed) {
            window.resetVoiceForm();
          }
        } else {
          // No unsaved changes, just reset anyway for consistency
          window.resetVoiceForm();
        }
      } else {
        // Fallback: force navigation with reset parameter
        navigate('/voice-form?reset=true', { replace: true });
      }
    }
    // If not on new form route, let NavLinkWithWarning handle it normally
  };

  return (
    <header className="fixed top-0 left-0 right-0 bg-slate-700 text-white shadow-lg z-50">
      <nav className="container mx-auto px-4 h-16 flex items-center justify-between">
        <div className="flex items-center text-start">
          <NavLinkWithWarning to="/" className="flex items-center text-2xl font-bold hover:text-blue-100">
          {/* <img src={LogoImg} className="w-full h-auto max-h-10" alt="Atrium app"/>*/}
            <img src={LogoImg} className="w-auto h-10 object-contain" alt="Atrium app"/>          
          <h1 className=" ml-2 mt-1 text-2xl font-semibold hidden lg:block text-white hover:text-gray-100">Atrium Voice Notetaking</h1>
          </NavLinkWithWarning>
        </div>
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
          <li>
            <InfoButton
              title="User Manual for Atrium Voice Notetaking App"  isOpen={isInfoOpen}  setIsOpen={setIsInfoOpen}              
            />
          </li>
          {isAuthenticated && (
            <li>
              <NavLinkWithWarning 
                to="/voice-form" 
                className="bg-white text-gray-800 font-semibold rounded border-b-2 border-green-500 hover:border-green-600 hover:bg-green-500 hover:text-white shadow-md py-2 px-6 inline-flex items-center"
                onClick={handleNewSheetClick} >
                 <span class="mr-2 hidden lg:block">New Sheet</span>
                  <span class="mr-2 block lg:hidden">New</span>
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-plus-icon lucide-plus"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
              </NavLinkWithWarning>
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
                  className="bg-white text-gray-800 font-semibold rounded 
             border-b-2 border-b-red-500 
             hover:border-b-red-600 hover:bg-red-500 hover:text-white 
             shadow-md py-2 px-6 inline-flex items-center" >
                 <span class="mr-2">Logout</span>
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-log-out-icon lucide-log-out"><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/></svg>
              
                </button>
              </div>
            ) : (
              <NavLinkWithWarning
                to="/login"
                className="bg-white text-gray-800 font-semibold rounded border-b-2 border-blue-500 hover:border-blue-600 hover:bg-blue-500 hover:text-white shadow-md py-2 px-6 inline-flex items-center"
                
              >
                 <span class="mr-2">Sign In</span>
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-square-arrow-right-enter-icon lucide-square-arrow-right-enter"><path d="m10 16 4-4-4-4"/><path d="M3 12h11"/><path d="M3 8V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3"/></svg>
              </NavLinkWithWarning>
            )}
          </li>
        </ul>
      </nav>
    </header>
  );
}

export default Header; 