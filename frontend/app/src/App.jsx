// test
import {useState} from 'react';
import { Routes, Route } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import AboutPage from './pages/AboutPage';
import VoiceControlledForm from './pages/VoiceControlledForm';
import VoiceControlledFormBorges from './pages/VoiceControlledForm-borges';
import ASRTestPage from './pages/ASRTestPage';
import ASRTestOriginalPage from './pages/ASRTestOriginalPage';
import FormSubmissionsTable from './components/FormSubmissionsTable';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import { FormProvider } from './context/FormContext';
import { AuthProvider } from './context/AuthContext';
import { UnsavedChangesProvider } from './components/NavLinkWithWarning';
import useAppWakeLock from './hooks/useAppWakeLock';
import TermsOfUse from './components/Termsofuse';
import './App.css';

function HomePage({isInfoOpen}) {
    return (
        <div className="container mx-auto px-4 py-8">
            <h1 className="text-2xl font-semibold mb-6 block lg:hidden">Atrium Voice Notetaking</h1>

            <div className="mb-10">
                <FormSubmissionsTable isInfoOpen={isInfoOpen}/>
            </div>
        </div>
    );
}

function App() {
    const { isSupported: wakeLockSupported, isActive: wakeLockActive } = useAppWakeLock(true);

    const [isInfoOpen, setIsInfoOpen] = useState(false);

    return (
        <AuthProvider>
            <FormProvider>
                <UnsavedChangesProvider>
                    <div className="flex flex-col min-h-screen bg-gray-50 border">
                        {/* Header */}
                        <Header isInfoOpen={isInfoOpen}
                                setIsInfoOpen={setIsInfoOpen}/>
                                  
                       
                        {/* Wake Lock Status (fixed overlay) */}
                        <div className="fixed bottom-0 right-0 m-2 z-50 text-xs text-gray-600 bg-white bg-opacity-80 px-2 py-1 rounded shadow">
                            {wakeLockSupported
                                ? (wakeLockActive ? 'Screen will stay on' : 'Screen may sleep')
                                : 'Wake Lock not supported'}
                        </div>

                        {/* Main content area (grows to fill available space) */}
                        <main className="flex-grow pt-8 mt-12 pb-6">
                             <div className="max-w-5xl mx-auto px-6 border bg-gray-100 bg-opacity-80 min-h-[80vh]">
                                <Routes>
                                    <Route path="/login" element={<LoginPage />} />
                                    <Route path="/register" element={<RegisterPage />} />
                                    <Route path="/about" element={<AboutPage />} />

                                    <Route path="/" element={
                                        <ProtectedRoute>
                                            <HomePage isInfoOpen={isInfoOpen}/>
                                        </ProtectedRoute>
                                    } />

                                    <Route path="/terms" element={<TermsOfUse />} />

                                    {/* <Route path="/form" element={
                                        <ProtectedRoute>
                                        <FormPage />
                                        </ProtectedRoute>
                                    } /> */}

                                    {/* Original VoiceControlledForm routes - commented out */}
                                    {/* <Route path="/voice-form" element={
                                        <ProtectedRoute>
                                            <VoiceControlledForm />
                                        </ProtectedRoute>
                                    } />

                                    <Route path="/voice-form/:id" element={
                                        <ProtectedRoute>
                                            <VoiceControlledForm />
                                        </ProtectedRoute>
                                    } /> */}

                                    {/* VoiceControlledFormBorges routes - using Borges ASR service */}
                                    <Route path="/voice-form" element={
                                        <ProtectedRoute>
                                            <VoiceControlledFormBorges />
                                        </ProtectedRoute>
                                    } />

                                    <Route path="/voice-form/:id" element={
                                        <ProtectedRoute>
                                            <VoiceControlledFormBorges />
                                        </ProtectedRoute>
                                    } />

                                    <Route path="/asr-test" element={
                                        <ProtectedRoute>
                                            <ASRTestPage />
                                        </ProtectedRoute>
                                    } />

                                    <Route path="/asr-test-original" element={
                                        <ProtectedRoute>
                                            <ASRTestOriginalPage />
                                        </ProtectedRoute>
                                    } />
                                </Routes>  
                            </div>                        
                        </main>
                        <Footer />
                    </div>
                </UnsavedChangesProvider>
            </FormProvider>
        </AuthProvider>
    );
}

export default App;
