import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import SpeechRecognition, { useSpeechRecognition } from "react-speech-recognition";
import { useFormContext } from "../context/FormContext";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useUnsavedChangesWarning } from "../hooks/useUnsavedChangesWarning";
import { useRegisterUnsavedChanges } from "../components/NavLinkWithWarning";
// Audio recording
//import { useAudioRecorder } from "../hooks/useAudioRecorder";
import { useAudioRecorder } from "../hooks/useAudioRecorder1";
import { v4 as uuidv4 } from "uuid";
import { Mic } from 'lucide-react';
import { useBlocker } from '../hooks/useBlocker';
import { Loader } from 'lucide-react';  // Import Loader icon
import { Switch } from '@headlessui/react';
import ExportCsvButton from '../hooks/ExportCsvButton';

export default function VoiceControlledForm() {
  const [formData, setFormData] = useState({ title: '', description: '',interpretation:'' });
  const [initialFormData, setInitialFormData] = useState({ title: '', description: '',interpretation:'' });
  const [focusedField, setFocusedField] = useState('title');
  const [browserSupported, setBrowserSupported] = useState(true);
  const [cursorPositions, setCursorPositions] = useState({ title: 0, description: 0,interpretation:0 });
  const [submitted, setSubmitted] = useState(false);
  const [formModified, setFormModified] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingEnabled, setRecordingEnabled] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [isEditMode, setIsEditMode] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [existingRecordingUrl, setExistingRecordingUrl] = useState(null);

  const { addFormSubmission } = useFormContext();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const { id } = useParams(); // Get the form ID from URL parameters

  // Define hasUnsavedChanges condition - only if editable AND actually changed
  const hasUnsavedChanges =
    canEdit && // Only consider changes if the user can edit
    formModified && // Form has been modified
    !submitted && // Not already submitted
    (formData.title !== initialFormData.title || formData.description !== initialFormData.description || formData.interpretation !== initialFormData.interpretation); // Actual change from initial state

  // Register with the UnsavedChangesProvider (for NavLinkWithWarning)
  useRegisterUnsavedChanges('voice-form', hasUnsavedChanges);
  // Use the unified navigation blocker
  useBlocker(hasUnsavedChanges, 'You have unsaved changes. Are you sure you want to leave?');

  // Audio recording
  const userId = user?.id || 0; // Use actual user ID from Auth context
  console.log('Current user ID:', userId);
  const [recordingSessionId, setRecordingSessionId] = useState(() => {
    const existing = localStorage.getItem("session_id");
    if (existing) return existing;
    const newId = `${new Date().toISOString().replace(/[-:]/g, "_")}_${uuidv4()}`;
    localStorage.setItem("session_id", newId);
    return newId;
  });

  const { audioURL, startRecording, stopRecording, getAudioBlob } = useAudioRecorder(userId, recordingSessionId);

  // Fetch form data if in edit mode
  useEffect(() => {
    if (id) {
      setIsEditMode(true);
      setIsLoading(true);

      const fetchFormData = async () => {
        try {
          const apiBase = import.meta.env.VITE_API_BASE_URL;
          const token = localStorage.getItem('token');
          const response = await fetch(`${apiBase}/context-sheets/${id}`, {
            headers: {
              'Authorization': token,
            },
          });

          if (!response.ok) {
            throw new Error('Failed to fetch form data');
          }

          const data = await response.json();
          console.log('Fetched form data:', data);
         
          // Use the can_edit flag from the API response
          setCanEdit(data.can_edit);

          const loadedFormData = {
            title: data.title || '',
            description: data.description || '',
            interpretation:data.interpretation || ''
          };

          // Set both current and initial form data
          setFormData(loadedFormData);
          setInitialFormData(loadedFormData);

          // If there's a recording, set up the URL for playback
          if (data.recording_filename) {
            // Create a URL that includes the token - this will be used for a custom fetch
            const recordingFilename = data.recording_filename;
            setExistingRecordingUrl(`${apiBase}/recordings/${recordingFilename}`);
            // Only try to preload the audio if user can edit (is the creator)
            if (data.can_edit) {
              // Try to preload the audio with authorization headers
              const fetchAudio = async () => {
                try {
                  const audioResponse = await fetch(`${apiBase}/recordings/${recordingFilename}`, {
                    headers: {
                      'Authorization': token,
                    },
                  });

                  if (!audioResponse.ok) {
                    if (audioResponse.status === 403) {
                      console.log('Access denied for audio: user is not the creator');
                      // Don't show an error message since this is expected behavior
                      return;
                    }
                    throw new Error(`Failed to fetch audio: ${audioResponse.status}`);
                  }

    
                  // Create an object URL from the audio blob
                  const audioBlob = await audioResponse.blob();
                  const audioObjectUrl = URL.createObjectURL(audioBlob);
                  setExistingRecordingUrl(audioObjectUrl);
                  
                } catch (audioErr) {
                  console.error('Error fetching audio:', audioErr);
                  setSubmitError('Failed to load the existing recording.');
                }
              };

              fetchAudio();
            }
          }

        } catch (err) {
          setSubmitError('Error loading form: ' + err.message);
        } finally {
          setIsLoading(false);
        }
      };

      fetchFormData();
    }

    // Clean up object URL when component unmounts
    return () => {
      if (existingRecordingUrl && existingRecordingUrl.startsWith('blob:')) {
        URL.revokeObjectURL(existingRecordingUrl);
      }
    };
  }, [id]);

  const fieldRefs = {
    title: useRef(null),
    description: useRef(null),
    interpretation:useRef(null)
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
      body = new FormData();
      body.append('title', formData.title);
      body.append('description', formData.description);
      body.append('interpretation', formData.interpretation);
      // TODO: if isRecording first to get the audio blob
      // then stop the recording, this populates the audio url
      // and then send everything as multipart/form-data
      //if (audioURL) {   
      let audioBlob = null;
      // Stop recording if it's still active 
      if (isRecording) {
        audioBlob = await stopRecording();
        setIsRecording(false);
        if (!audioBlob) {
          throw new Error('Failed to get audio recording');
        }
        // Send as multipart/form-data
        // body = new FormData();
        // body.append('title', formData.title);
        // body.append('description', formData.description);
        //body.append('audio', audioBlob, 'recording.webm');
      } else {
        // If not recording but we have audioURL, try to get the existing blob
        audioBlob = getAudioBlob();
        // if (!audioBlob) {
        //   throw new Error('No audio recording available');
        // }
        // body = new FormData();
        // body.append('title', formData.title);
        // body.append('description', formData.description);
        //body.append('audio', audioBlob, 'recording.webm');
      }
      if (audioBlob) {
        body.append('audio', audioBlob, 'recording.webm');
      }
      //} else {
      // Send as form-data without audio
      // body = new FormData();
      // body.append('title', formData.title);
      // body.append('description', formData.description);
      //}

      // Set the endpoint and method based on edit mode
      const endpoint = isEditMode
        ? `${apiBase}/context-sheets/${id}`
        : `${apiBase}/context-sheets/`;
      const method = isEditMode ? 'PUT' : 'POST';

      // Do not set Content-Type, browser will set it with boundary
      const response = await fetch(endpoint, {
        method,
        headers,
        body,
      });

      if (!response.ok) throw new Error('Failed to submit form');

      setSubmitted(true);
      setFormModified(false);

      setTimeout(() => {
        if (isEditMode) {
          // Return to the forms list
          navigate('/');
        } else {
          // Clear the form for a new entry
          setFormData({ title: '', description: '' ,interpretation:''});
          setCursorPositions({ title: 0, description: 0 ,interpretation:0 });
          setSubmitted(false);
        }
      }, 3000);
    } catch (err) {
      setSubmitError('Submission failed: ' + err.message);
    }
  }, [formData, audioURL, isRecording, stopRecording, getAudioBlob, isEditMode, id, navigate]);

  const handleInputChange = useCallback((e, field) => {
    const { value } = e.target;
    setFormData((prev) => ({ ...prev, [field]: value }));

    // Update formModified based on actual changes from initial state
    const updatedFormData = { ...formData, [field]: value };
    const hasChanged =
      updatedFormData.title !== initialFormData.title ||
      updatedFormData.description !== initialFormData.description;
      updatedFormData.interpretation !== initialFormData.interpretation;

    setFormModified(hasChanged);
  }, [formData, initialFormData]);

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
      <h2 className="text-3xl font-bold mb-6 text-center">
        {isEditMode ? 'Edit Context Sheet' : 'New Context Sheet'}
      </h2>

      {isLoading && (
        <div className="flex items-center justify-center p-8">
          <Loader className="h-8 w-8 animate-spin text-blue-500" />
          <span className="ml-2 text-blue-500 font-medium">Loading form data...</span>
        </div>
      )}

      {isEditMode && !canEdit && !isLoading && (
        <div className="mb-6 bg-yellow-100 border border-yellow-400 text-yellow-700 px-4 py-3 rounded relative" role="alert">
          <strong className="font-bold">View only mode!</strong>
          <span className="block sm:inline"> You can view this form but cannot edit it as you are not the creator. Only the original creator can make changes.</span>
        </div>
      )}

      {submitted && (
        <div className="mb-6 bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded relative" role="alert">
          <strong className="font-bold">Success!</strong>
          <span className="block sm:inline"> Your form has been {isEditMode ? 'updated' : 'submitted'} successfully.</span>
        </div>
      )}

      {submitError && (
        <div className="mb-4 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative" role="alert">
          <span className="block sm:inline">{submitError}</span>
        </div>
      )}

      {/* Show recording controls if editable */}
      {(!isEditMode || (isEditMode && canEdit)) && (
        <>
          {/* Listening toggle button with mic icon */}
          <div className="flex flex-wrap gap-2 mb-4 items-center justify-center">
            <button
              type="button"
              onClick={handleListeningToggle}
              disabled={isStopping}
              className={`w-16 h-16 flex items-center justify-center rounded-full p-0 focus:outline-none focus:ring-2 transition-colors duration-200 ${isListening ? 'bg-green-600 text-white' : 'bg-gray-300 text-gray-700 hover:bg-gray-400'
                } ${isStopping ? 'opacity-50 cursor-not-allowed' : ''}`}
              aria-pressed={isListening}
              aria-label={isListening ? 'Stop Listening' : 'Start Listening'}
            >
              <Mic size={46} />
            </button>
            {/* <button 
              onClick={tempResetTranscript}
              className="bg-gray-500 text-white px-4 py-2 rounded-md hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-500"
            >
              Reset
            </button> */}
            {/* Recording toggle switch */}
            <span className="mr-2 font-medium text-gray-700">Audio Recording: </span>
            <Switch
              checked={recordingEnabled}
              onChange={setRecordingEnabled}
              className={`${recordingEnabled ? 'bg-purple-600' : 'bg-gray-300'}
    relative flex h-7 w-14 cursor-pointer rounded-full p-1 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500`}
            >
              <span
        aria-hidden="true"
        className={`pointer-events-none inline-block size-5 rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${recordingEnabled ? 'translate-x-7' : 'translate-x-1'}`}
      />
            </Switch>
            <span className="ml-2 text-xs text-gray-500">{recordingEnabled ? 'On' : 'Off'}</span> 
          </div>
          <div className="mb-2 text-end">
           <ExportCsvButton sheetId={id} />
          </div>

        </>
      )}

      <form onSubmit={handleSubmit} className="bg-white shadow-md rounded-lg p-6 mb-6">
        <div className="mb-4">
          <label
            htmlFor="title"
            className={`block text-gray-700 mb-2 ${focusedField === 'title' ? 'font-bold text-blue-600' : ''}`}
          >
            Context Number
          </label>
          <input
            id="title"
            type="text"
            ref={fieldRefs.title}
            value={formData.title}
            onChange={(e) => handleInputChange(e, 'title')}
            onFocus={() => setFocusedField('title')}
            onSelect={(e) => handleCursorPosition(e, 'title')}
            onKeyUp={(e) => handleCursorPosition(e, 'title')}
            onMouseUp={(e) => handleCursorPosition(e, 'title')}
            onClick={(e) => handleCursorPosition(e, 'title')}
            disabled={isEditMode && !canEdit} // Disable if in view-only mode
            className={`w-full px-3 py-2 border ${focusedField === 'title'
                ? 'border-blue-500 ring-2 ring-blue-200'
                : 'border-gray-300'
              } rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${isEditMode && !canEdit ? 'bg-gray-100' : ''
              }`}
          />
        </div>

        <div className="mb-4">
          <label
            htmlFor="description"
            className={`block text-gray-700 mb-2 ${focusedField === 'description' ? 'font-bold text-blue-600' : ''}`}
          >
            Description
          </label>
          <textarea
            id="description"
            ref={fieldRefs.description}
            value={formData.description}
            onChange={(e) => handleInputChange(e, 'description')}
            onFocus={() => setFocusedField('description')}
            onSelect={(e) => handleCursorPosition(e, 'description')}
            onKeyUp={(e) => handleCursorPosition(e, 'description')}
            onMouseUp={(e) => handleCursorPosition(e, 'description')}
            onClick={(e) => handleCursorPosition(e, 'description')}
            disabled={isEditMode && !canEdit} // Disable if in view-only mode
            rows={6}
            className={`w-full px-3 py-2 border ${focusedField === 'description'
                ? 'border-blue-500 ring-2 ring-blue-200'
                : 'border-gray-300'
              } rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${isEditMode && !canEdit ? 'bg-gray-100' : ''
              }`}
          />
        </div>

        <div className="mb-4">
          <label
            htmlFor="interpretation"
            className={`block text-gray-700 mb-2 ${focusedField === 'interpretation' ? 'font-bold text-blue-600' : ''}`}
          >
            Interpretation
          </label>
          <textarea
            id="interpretation"
            ref={fieldRefs.interpretation}
            value={formData.interpretation}
            onChange={(e) => handleInputChange(e, 'interpretation')}
            onFocus={() => setFocusedField('interpretation')}
            onSelect={(e) => handleCursorPosition(e, 'interpretation')}
            onKeyUp={(e) => handleCursorPosition(e, 'interpretation')}
            onMouseUp={(e) => handleCursorPosition(e, 'interpretation')}
            onClick={(e) => handleCursorPosition(e, 'interpretation')}
            disabled={isEditMode && !canEdit} // Disable if in view-only mode
            rows={6}
            className={`w-full px-3 py-2 border ${focusedField === 'interpretation'
                ? 'border-blue-500 ring-2 ring-blue-200'
                : 'border-gray-300'
              } rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${isEditMode && !canEdit ? 'bg-gray-100' : ''
              }`}
          />
        </div>

        <button
          type="submit"
          disabled={isEditMode && !canEdit} // Disable if in view-only mode
          className={`bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 mr-2 ${isEditMode && !canEdit ? 'opacity-50 cursor-not-allowed' : ''
            }`}
        >
          {isEditMode ? 'Update' : 'Submit'}
        </button>

        {isEditMode && ( 
          <button
            type="button"
            onClick={async () => {
              const confirmed = window.confirm("Are you sure you want to delete this?");
              if (!confirmed) return;

              try {
                 const apiBase = import.meta.env.VITE_API_BASE_URL;
                 const token = localStorage.getItem('token');                    
                  const response = await fetch(`${apiBase}/context-sheets/${id}`, {
                      method: 'DELETE',
                      headers: {
                        'Authorization': token,
                      }
                  });

                if (!response.ok) {
                  throw new Error(`Server error: ${response.status}`);
                }

                // Optional: navigate or update UI after success
                navigate('/');
              } catch (error) {
                console.error('API call failed:', error);
                alert('Failed to delete. Please try again.');
              }
            }}
            className="bg-red-500 text-white px-4 py-2 rounded-md hover:bg-red-600 focus:outline-none focus:ring-2 focus:ring-red-500 mr-2"
          >
            Delete
          </button>


        )}

        {isEditMode && (
          <button
            type="button"
            onClick={() => navigate('/')}
            className="bg-gray-500 text-white px-4 py-2 rounded-md hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-500"
          >
            Cancel
          </button>
        )}
      </form>

      {/* Add the audio playback section */}
      {isEditMode && existingRecordingUrl && (
        <div className="mt-4 p-4 bg-gray-50 rounded-lg border border-gray-200 mb-6">
          <h3 className="text-lg font-medium text-gray-800 mb-2">Existing Recording</h3>
          <p className="text-sm text-gray-600 mb-2">
            {canEdit
              ? "This context sheet has an audio recording attached. You can listen to it below:"
              : "This context sheet has an audio recording attached, but only the creator can play it."}
          </p>
          {canEdit ? (
            <>
            <audio
              controls
              src={existingRecordingUrl}
              className="w-full"
              
              onError={(e) => {
                console.error("Audio playback error:", e);
                // setSubmitError("Failed to load the audio recording. Please try refreshing the page.");
              }}
            />
            
            <a href={existingRecordingUrl}                
              download
             className="mt-2 bg-gray-100 border border-gray-300 text-black px-3 py-1 rounded text-sm shadow-sm hover:bg-gray-200 inline-flex items-center gap-1"
            >
              ⬇️ Download Audio

            </a>
            </>
          ) : (
            <div className="bg-gray-200 p-3 rounded text-center text-gray-600">
              Audio playback restricted to the creator
            </div>
          )}
        </div>
      )}



      {/* Show current recording playback if available */}
      {audioURL && (
        <div className="mt-4">
          <p className="text-sm font-medium text-gray-600 mb-1">Current Recording:</p>
          <audio controls src={audioURL} className="w-full" />
        </div>
      )}

      {(!isEditMode || (isEditMode && canEdit)) && (
        <div className="mt-6 p-4 bg-gray-100 rounded-lg">
          <p className="font-medium">Current field: <span className="text-blue-600">{focusedField}</span></p>
          <p className="font-medium">Cursor position: <span className="text-blue-600">{cursorPositions[focusedField]}</span></p>
          <p className="mt-2"><strong>Transcript:</strong> <span className="italic">{transcript}</span></p>

          <div className="mt-4 bg-yellow-50 p-3 rounded-md border border-yellow-200">
            <p className="text-sm text-gray-700 font-medium">Voice Commands:</p>
            <ul className="list-none pl-5 text-sm text-gray-600 mt-1">
              <li>"next field" - Move to the next input</li>
              <li>"previous field" - Move to the previous input</li>
              <li>"clearfield" - Clear the current field</li>
              <li>"submit form" - Submit the form</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
