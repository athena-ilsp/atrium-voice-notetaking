// test
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Header from './components/Header';
//import FormPage from './pages/FormPage';
import AboutPage from './pages/AboutPage';
import VoiceControlledForm from './pages/VoiceControlledForm';
import FormSubmissionsTable from './components/FormSubmissionsTable';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import { FormProvider } from './context/FormContext';
import { AuthProvider } from './context/AuthContext';
import { UnsavedChangesProvider } from './components/NavLinkWithWarning';
import useAppWakeLock from './hooks/useAppWakeLock';
import './App.css';

function HomePage() {
  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-6">Welcome to Our App</h1>
      
      <div className="mb-10">
        <FormSubmissionsTable />
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-10">
        <div className="bg-white p-6 rounded-lg shadow-md">
          <h2 className="text-xl font-semibold mb-4">About</h2>
          <p className="text-gray-600">
            Some desctiption.
          </p>
          {/* <div className="mt-4 flex justify-center">
            <a href="https://react.dev" target="_blank" className="flex items-center justify-center p-4 bg-gray-100 rounded-lg hover:bg-gray-200 w-24 h-24">
              <img src="/src/assets/react.svg" className="h-16" alt="React logo" />
            </a>
          </div> */}
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow-md">
          <h2 className="text-xl font-semibold mb-4">Features</h2>
          <ul className="list-disc pl-5 space-y-2 text-gray-600 text-left">
            {/* <li>Multi-page navigation with React Router</li>
            <li>Responsive design with Tailwind CSS</li> */}
            <li>Voice-controlled form input</li>
            <li>Data tables with sorting, filtering, and pagination</li>
            <li>Form submission tracking</li>
          </ul>
          {/* <div className="mt-4 flex justify-center">
            <a href="https://vite.dev" target="_blank" className="flex items-center justify-center p-4 bg-gray-100 rounded-lg hover:bg-gray-200 w-24 h-24">
              <img src="/vite.svg" className="h-16" alt="Vite logo" />
            </a>
          </div> */}
        </div>
      </div>
    </div>
  );
}

function App() {
  const { isSupported: wakeLockSupported, isActive: wakeLockActive } = useAppWakeLock(true);
  return (
    <Router>
      <AuthProvider>
        <FormProvider>
          <UnsavedChangesProvider>
            <div className="min-h-screen bg-gray-50">
              <Header />
              {/* Wake Lock Status */}
              <div className="fixed bottom-0 right-0 m-2 z-50 text-xs text-gray-600 bg-white bg-opacity-80 px-2 py-1 rounded shadow">
                {wakeLockSupported
                  ? (wakeLockActive ? 'Screen will stay on' : 'Screen may sleep')
                  : 'Wake Lock not supported'}
              </div>
              <main className="pt-20 pb-8">
                <Routes>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  
                  <Route path="/" element={
                    <ProtectedRoute>
                      <HomePage />
                    </ProtectedRoute>
                  } />
                  
                  {/* <Route path="/form" element={
                    <ProtectedRoute>
                      <FormPage />
                    </ProtectedRoute>
                  } /> */}
                  
                  <Route path="/voice-form" element={
                    <ProtectedRoute>
                      <VoiceControlledForm />
                    </ProtectedRoute>
                  } />
                  
                  <Route path="/voice-form/:id" element={
                    <ProtectedRoute>
                      <VoiceControlledForm />
                    </ProtectedRoute>
                  } />
                </Routes>
              </main>
            </div>
          </UnsavedChangesProvider>
        </FormProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;
