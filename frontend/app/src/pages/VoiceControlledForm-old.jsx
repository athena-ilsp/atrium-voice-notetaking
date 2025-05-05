import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import SpeechRecognition, { useSpeechRecognition } from "react-speech-recognition";
import { useFormContext } from "../context/FormContext";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useUnsavedChangesWarning } from "../hooks/useUnsavedChangesWarning";
import { useRegisterUnsavedChanges } from "../components/NavLinkWithWarning";

export default function VoiceControlledForm() {
  const [formData, setFormData] = useState({ field1: "", field2: "", field3: "", field4: "" });
  const [focusedField, setFocusedField] = useState("field1");
  const [browserSupported, setBrowserSupported] = useState(true);
  const [cursorPositions, setCursorPositions] = useState({ field1: 0, field2: 0, field3: 0, field4: 0 });
  const [submitted, setSubmitted] = useState(false);
  const [formModified, setFormModified] = useState(false);
  
  const { addFormSubmission } = useFormContext();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  
  // Define hasUnsavedChanges condition
  const hasUnsavedChanges = formModified && !submitted;
  
  // Register with the UnsavedChangesProvider (for NavLinkWithWarning)
  useRegisterUnsavedChanges('voice-form', hasUnsavedChanges);
  
  // Use our simple unsaved changes warning for other types of navigation
  const { navigateWithWarning } = useUnsavedChangesWarning(
    hasUnsavedChanges,
    "You have unsaved changes. Are you sure you want to leave this page?"
  );
  
  const fieldRefs = {
    field1: useRef(null),
    field2: useRef(null),
    field3: useRef(null),
    field4: useRef(null),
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

  const handleSubmit = useCallback((e) => {
    if (e) e.preventDefault();
    console.log("Form submitted:", formData);
    
    // Add form submission to context
    addFormSubmission(formData);
    
    // Show success message and mark as submitted (no more unsaved changes)
    setSubmitted(true);
    setFormModified(false);
    
    // Reset form after 3 seconds
    setTimeout(() => {
      setFormData({ field1: "", field2: "", field3: "", field4: "" });
      setCursorPositions({ field1: 0, field2: 0, field3: 0, field4: 0 });
      setSubmitted(false);
      
      // Optionally, navigate away after successful submission
      // navigate('/'); // Safe to use regular navigate since we've already set submitted=true and formModified=false
    }, 3000);
  }, [formData, addFormSubmission]);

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
      <h2 className="text-3xl font-bold mb-6 text-center">Voice Controlled Form</h2>
      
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
      
      <form onSubmit={handleSubmit} className="bg-white shadow-md rounded-lg p-6 mb-6">
        {Object.keys(formData).map((field, index) => (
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
        
        <button 
          type="button"
          onClick={() => navigateWithWarning('/')}
          className="bg-gray-500 text-white px-4 py-2 rounded-md hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-500"
        >
          Go Home (with warning)
        </button>
      </form>
      
      <div className="flex flex-wrap gap-2 mb-4">
        <button 
          onClick={() => SpeechRecognition.startListening({ continuous: true })}
          className={`px-4 py-2 rounded-md focus:outline-none focus:ring-2 ${
            listening 
              ? 'bg-green-500 text-white' 
              : 'bg-blue-500 text-white hover:bg-blue-600'
          }`}
        >
          {listening ? 'Listening...' : 'Start Listening'}
        </button>
        <button 
          onClick={SpeechRecognition.stopListening}
          className="bg-red-500 text-white px-4 py-2 rounded-md hover:bg-red-600 focus:outline-none focus:ring-2 focus:ring-red-500"
        >
          Stop
        </button>
        <button 
          onClick={tempResetTranscript}
          className="bg-gray-500 text-white px-4 py-2 rounded-md hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-500"
        >
          Reset
        </button>
      </div>
      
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
