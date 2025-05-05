import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import SpeechRecognition, { useSpeechRecognition } from "react-speech-recognition";
import { useFormContext } from "../context/FormContext";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useUnsavedChangesWarning } from "../hooks/useUnsavedChangesWarning";
import { useRegisterUnsavedChanges } from "../components/NavLinkWithWarning";
// Audio recording
//import { useAudioRecorder } from "../hooks/useAudioRecorder";
import { useAudioRecorder } from "../hooks/useAudioRecorder1";
import { v4 as uuidv4 } from "uuid";
import { Mic } from 'lucide-react';
import { useBlocker } from '../hooks/useBlocker';

export default function VoiceControlledForm() {
  const [formData, setFormData] = useState({ title: '', description: '' });
  const [focusedField, setFocusedField] = useState('title');
  const [browserSupported, setBrowserSupported] = useState(true);
  const [cursorPositions, setCursorPositions] = useState({ title: 0, description: 0 });
  const [submitted, setSubmitted] = useState(false);
  const [formModified, setFormModified] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingEnabled, setRecordingEnabled] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [submitError, setSubmitError] = useState('');
  
  const { addFormSubmission } = useFormContext();
  // Audio recording
  const userId = 1; // Replace with dynamic user ID from auth
  const [recordingSessionId, setRecordingSessionId] = useState(() => {
    const existing = localStorage.getItem("session_id");
    if (existing) return existing;
    const newId = `${new Date().toISOString().replace(/[-:]/g, "_")}_${uuidv4()}`;
    localStorage.setItem("session_id", newId);
    return newId;
  });

  const { audioURL, startRecording, stopRecording, getAudioBlob } = useAudioRecorder(userId, recordingSessionId);


  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  
  // Define hasUnsavedChanges condition
  const hasUnsavedChanges = formModified && !submitted;
  
  // Register with the UnsavedChangesProvider (for NavLinkWithWarning)
  useRegisterUnsavedChanges('voice-form', hasUnsavedChanges);
  // Use the unified navigation blocker
  useBlocker(hasUnsavedChanges, 'You have unsaved changes. Are you sure you want to leave?');
  
  const fieldRefs = {
    title: useRef(null),
    description: useRef(null),
  };

  // Create an object for speech recognition with separate callback references
  const resetTranscriptRef = useRef();

  // Make a temporary version for use before the hook is called
  const tempResetTranscript = useCallback(() => {
    if (resetTranscriptRef.current) {
      resetTranscriptRef.current();
    }
  }, []);

  useEffect(() => {
    // Check browser support on component mount
    if (!SpeechRecognition.browserSupportsSpeechRecognition()) {
      setBrowserSupported(false);
    }
  }, []);

  // Track form changes to detect unsaved work
  useEffect(() => {
    // Check if any field has content (meaning the form was modified)
    const isModified = Object.values(formData).some(value => value.trim() !== "");
    setFormModified(isModified);
  }, [formData]);

  const moveFocus = useCallback((direction) => {
    const fieldNames = Object.keys(fieldRefs);
    const currentIndex = fieldNames.indexOf(focusedField);
    const newIndex = currentIndex + direction;
    if (newIndex >= 0 && newIndex < fieldNames.length) {
      setFocusedField(fieldNames[newIndex]);
      fieldRefs[fieldNames[newIndex]].current.focus();
    }
  }, [focusedField]);

  const clearField = useCallback(() => {
    setFormData((prev) => ({ ...prev, [focusedField]: "" }));
    setCursorPositions((prev) => ({ ...prev, [focusedField]: 0 }));
  }, [focusedField]);

  const handleSubmit = useCallback(async (e) => {
    if (e) e.preventDefault();
    setSubmitError('');
    const apiBase = import.meta.env.VITE_API_BASE_URL;
    const token = localStorage.getItem('token');
    try {
      let body;
      let headers = { 'Authorization': token };
      if (audioURL) {
        // Stop recording if it's still active
        if (isRecording) {
          const audioBlob = await stopRecording();
          setIsRecording(false);
          if (!audioBlob) {
            throw new Error('Failed to get audio recording');
          }
          // Send as multipart/form-data
          body = new FormData();
          body.append('title', formData.title);
          body.append('description', formData.description);
          body.append('audio', audioBlob, 'recording.webm');
        } else {
          // If not recording but we have audioURL, try to get the existing blob
          const audioBlob = getAudioBlob();
          if (!audioBlob) {
            throw new Error('No audio recording available');
          }
          body = new FormData();
          body.append('title', formData.title);
          body.append('description', formData.description);
          body.append('audio', audioBlob, 'recording.webm');
        }
      } else {
        // Send as form-data without audio
        body = new FormData();
        body.append('title', formData.title);
        body.append('description', formData.description);
      }
      // Do not set Content-Type, browser will set it with boundary
      const response = await fetch(`${apiBase}/context-sheets/`, {
        method: 'POST',
        headers,
        body,
      });
      if (!response.ok) throw new Error('Failed to submit form');
      setSubmitted(true);
      setFormModified(false);
      setTimeout(() => {
        setFormData({ title: '', description: '' });
        setCursorPositions({ title: 0, description: 0 });
        setSubmitted(false);
      }, 3000);
    } catch (err) {
      setSubmitError('Submission failed: ' + err.message);
    }
  }, [formData, audioURL, getAudioBlob]);

  const handleInputChange = useCallback((e, field) => {
    const { value } = e.target;
    setFormData((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleCursorPosition = useCallback((e, field) => {
    const cursorPos = e.target.selectionStart;
    setCursorPositions((prev) => ({ ...prev, [field]: cursorPos }));
  }, []);

  const updateField = useCallback((text) => {
    console.log("Spoken text:", text);
    if (text.length === 0 || ["next field", "previous field", "clearfield", "submit form"].includes(text.toLowerCase())) return; // Ignore command words
    
    // Insert text at cursor position with spaces before and after
    setFormData((prev) => {
      const currentValue = prev[focusedField];
      const cursorPos = cursorPositions[focusedField];
      
      // Determine if we need spaces before and after
      const needsSpaceBefore = cursorPos > 0 && currentValue[cursorPos - 1] !== ' ' && currentValue.length > 0;
      const needsSpaceAfter = cursorPos < currentValue.length && currentValue[cursorPos] !== ' ' && currentValue.length > 0;
      
      // Create the text to insert with appropriate spacing
      const insertText = 
        (needsSpaceBefore ? ' ' : '') + 
        text + 
        (needsSpaceAfter ? ' ' : '');
      
      // Create the new value by inserting text at cursor position
      const newValue = 
        currentValue.substring(0, cursorPos) + 
        insertText + 
        currentValue.substring(cursorPos);
      
      // Update cursor position for next insertion
      const newCursorPos = cursorPos + insertText.length;
      setTimeout(() => {
        if (fieldRefs[focusedField].current) {
          fieldRefs[focusedField].current.selectionStart = newCursorPos;
          fieldRefs[focusedField].current.selectionEnd = newCursorPos;
          setCursorPositions((prev) => ({ ...prev, [focusedField]: newCursorPos }));
        }
      }, 0);
      
      return { ...prev, [focusedField]: newValue };
    });
  }, [focusedField, cursorPositions]);

  // Memoize the commands array to prevent unnecessary re-renders
  const commands = useMemo(() => [
    {
      command: "next field",  // επόμενο
      callback: () => {
        tempResetTranscript(); // prevent updating the field with the command word
        moveFocus(1)
      },
    },
    {
      command: "previous field", // προηγούμενο
      callback: () => {
        tempResetTranscript();
        moveFocus(-1)
      },
    },
    {
      command: "clearfield", // καθάρισμα
      callback: () => clearField(),
    },
    {
      command: "submit form", // υποβολή
      callback: () => {
        handleSubmit();
      },
    },
    {
      command: "*", // Capture any spoken text
      callback: (spokenText) => updateField(spokenText),
    },
  ], [moveFocus, clearField, handleSubmit, updateField, tempResetTranscript]);

  const { transcript, listening, resetTranscript } = useSpeechRecognition({ commands });

  // Store the resetTranscript function in the ref
  useEffect(() => {
    resetTranscriptRef.current = resetTranscript;
  }, [resetTranscript]);

  // Handler for listening toggle
  const handleListeningToggle = async () => {
    if (isListening) {
      setIsStopping(true);
      SpeechRecognition.stopListening();
      setIsListening(false);
      if (recordingEnabled && isRecording) {
        await stopRecording();
        setIsRecording(false);
      }
      setIsStopping(false);
    } else {
      SpeechRecognition.startListening({ continuous: true });
      setIsListening(true);
      if (recordingEnabled && !isRecording) {
        startRecording();
        setIsRecording(true);
      }
    }
  };

  // If listening is stopped by other means, also stop recording if enabled
  useEffect(() => {
    if (!isListening && isRecording) {
      stopRecording();
      setIsRecording(false);
    }
    // eslint-disable-next-line
  }, [isListening]);

  if (!browserSupported) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-2xl">
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative" role="alert">
          <strong className="font-bold">Browser not supported!</strong>
          <p className="block sm:inline"> Your browser does not support speech recognition.</p>
          <p className="mt-2">Please try using Chrome, Edge, or another modern browser.</p>
        </div>
        
        <form onSubmit={handleSubmit} className="bg-white shadow-md rounded-lg p-6 mb-6 mt-6">
          {Object.keys(formData).map((field, index) => (
            <div key={index} className="mb-4">
              <label htmlFor={field} className="block text-gray-700 mb-2">
                {field.charAt(0).toUpperCase() + field.slice(1)}
              </label>
              <input
                id={field}
                type="text"
                value={formData[field]}
                onChange={(e) => handleInputChange(e, field)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          ))}
          <button 
            type="submit" 
            className="bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 mr-2"
          >
            Submit
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <h2 className="text-3xl font-bold mb-6 text-center">Sceleton sheet</h2>
      
      {submitted && (
        <div className="mb-6 bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded relative" role="alert">
          <strong className="font-bold">Success!</strong>
          <span className="block sm:inline"> Your form has been submitted successfully.</span>
        </div>
      )}
      
      {formModified && !submitted && (
        <div className="mb-6 bg-yellow-100 border border-yellow-400 text-yellow-700 px-4 py-3 rounded relative" role="alert">
          <strong className="font-bold">Unsaved changes!</strong>
          <span className="block sm:inline"> You have unsaved changes. Please submit the form or you'll lose your data if you navigate away.</span>
        </div>
      )}
      
      {submitError && (
        <div className="mb-4 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative" role="alert">
          <span className="block sm:inline">{submitError}</span>
        </div>
      )}
      
      <form onSubmit={handleSubmit} className="bg-white shadow-md rounded-lg p-6 mb-6">
        {['title', 'description'].map((field, index) => (
          <div key={index} className="mb-4">
            <label
              htmlFor={field}
              className={`block text-gray-700 mb-2 ${focusedField === field ? 'font-bold text-blue-600' : ''}`}
            >
              {field.charAt(0).toUpperCase() + field.slice(1)}
            </label>
            <input
              id={field}
              type="text"
              ref={fieldRefs[field]}
              value={formData[field]}
              onChange={(e) => handleInputChange(e, field)}
              onFocus={() => setFocusedField(field)}
              onSelect={(e) => handleCursorPosition(e, field)}
              onKeyUp={(e) => handleCursorPosition(e, field)}
              onMouseUp={(e) => handleCursorPosition(e, field)}
              onClick={(e) => handleCursorPosition(e, field)}
              className={`w-full px-3 py-2 border ${
                focusedField === field
                  ? 'border-blue-500 ring-2 ring-blue-200'
                  : 'border-gray-300'
              } rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500`}
            />
          </div>
        ))}
        <button
          type="submit"
          className="bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 mr-2"
        >
          Submit
        </button>
      </form>
      
      {/* Recording toggle switch */}
      <div className="flex items-center mb-4">
        <span className="mr-2 font-medium text-gray-700">Audio Recording</span>
        <button
          type="button"
          role="switch"
          aria-checked={recordingEnabled}
          onClick={() => setRecordingEnabled((v) => !v)}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 ${recordingEnabled ? 'bg-purple-600' : 'bg-gray-300'}`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${recordingEnabled ? 'translate-x-5' : 'translate-x-1'}`}
          />
        </button>
        <span className="ml-2 text-xs text-gray-500">{recordingEnabled ? 'On' : 'Off'}</span>
      </div>

      {/* Listening toggle button with mic icon */}
      <div className="flex flex-wrap gap-2 mb-4">
        <button
          type="button"
          onClick={handleListeningToggle}
          disabled={isStopping}
          className={`w-12 h-12 flex items-center justify-center rounded-full p-0 focus:outline-none focus:ring-2 transition-colors duration-200 ${
            isListening ? 'bg-green-600 text-white' : 'bg-gray-300 text-gray-700 hover:bg-gray-400'
          } ${isStopping ? 'opacity-50 cursor-not-allowed' : ''}`}
          aria-pressed={isListening}
          aria-label={isListening ? 'Stop Listening' : 'Start Listening'}
        >
          <Mic size={36} />
        </button>
        <button 
          onClick={tempResetTranscript}
          className="bg-gray-500 text-white px-4 py-2 rounded-md hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-500"
        >
          Reset
        </button>
      </div>

      {audioURL && (
        <div className="mt-4">
          <p className="text-sm font-medium text-gray-600 mb-1">Playback:</p>
          <audio controls src={audioURL} />
        </div>
      )}
      
      <div className="mt-6 p-4 bg-gray-100 rounded-lg">
        <p className="font-medium">Current field: <span className="text-blue-600">{focusedField}</span></p>
        <p className="font-medium">Cursor position: <span className="text-blue-600">{cursorPositions[focusedField]}</span></p>
        <p className="mt-2"><strong>Transcript:</strong> <span className="italic">{transcript}</span></p>
        
        <div className="mt-4 bg-yellow-50 p-3 rounded-md border border-yellow-200">
          <p className="text-sm text-gray-700 font-medium">Voice Commands:</p>
          <ul className="list-disc pl-5 text-sm text-gray-600 mt-1">
            <li>"next field" - Move to the next input</li>
            <li>"previous field" - Move to the previous input</li>
            <li>"clearfield" - Clear the current field</li>
            <li>"submit form" - Submit the form</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
