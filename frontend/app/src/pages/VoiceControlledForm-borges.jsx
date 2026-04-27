import React, { useState, useRef, useEffect, useCallback } from "react";
import { useWebSocketASRBorges } from "../hooks/useWebSocketASR-borges";

import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

import { useRegisterUnsavedChanges } from "../components/NavLinkWithWarning";
// Audio recording
//import { useAudioRecorder } from "../hooks/useAudioRecorder";
import { useAudioRecorder } from "../hooks/useAudioRecorder1";
import { v4 as uuidv4 } from "uuid";
import { Mic, MicOff, Play, Pause, RotateCcw, Volume2, Headphones,Save,CircleX,Trash2    } from 'lucide-react';
import { useBlocker } from '../hooks/useBlocker';
import { Loader } from 'lucide-react';  // Import Loader icon
import { Switch } from '@headlessui/react';
import { authenticatedFetch, authenticatedFetchJson } from '../utils/api';

import { logAudioSupportInfo } from '../utils/audioSupport';
import {useConfirm} from '../hooks/useConfirm';

import Collapse from "../components/Collapse";
import NEResponse from "../components/NEResponse";
import Export from "../components/Export";



//this is demo code, will be removed when enpoint will be ready

const annotatedDescrText='During the 2018 excavations at Trench V, a notable concentration of Middle Helladic pottery sherds was recovered from the primary fill (c402) of a large, sub-rectangular pit.During the 2018 excavations at Trench V, a notable concentration of Middle Helladic pottery sherds was recovered from the primary fill (c402) of a large, sub-rectangular pit.';

const annotatedInterpText='During the 2018 excavations at Trench V, a notable concentration of Middle Helladic pottery sherds was recovered from the primary fill (c402) of a large, sub-rectangular pit.';
 
const responsefromNer =
{
  "sentences": [
    {
      "text": "During the 2018 excavations at Trench V, a notable concentration of Middle Helladic pottery sherds was recovered from the primary fill (c402) of a large, sub-rectangular pit.",
      "ents": [
        {
          "start": 31,
          "end": 39,
          "label": "LOCATION",
          "text": "Trench V",
          "score": 0.7744557857513428
        },
        {
          "start": 84,
          "end": 98,
          "label": "ARTEFACT",
          "text": "pottery sherds",
          "score": 0.7802374362945557
        },
        {
          "start": 136,
          "end": 140,
          "label": "CONTEXT_ID",
          "text": "c402",
          "score": 0.9642389416694641
        },
        {
          "start": 154,
          "end": 173,
          "label": "CONTEXT",
          "text": "sub-rectangular pit",
          "score": 0.8009381890296936
        }
      ]
    }
  ]
};


const palette = {
  "ARTEFACT": "#FFB3B3",
  "PERIOD": "#B3D1FF",
  "LOCATION": "#B3FFB3",
  "CONTEXT": "#FFE6B3",
  "FEATURE": "#D9B3FF",
  "CONTEXT_ID": "#E8F1F2",
  "MATERIAL": "#FFCCB3",
  "SPECIES": "#B3FFE6"
};

const entities=responsefromNer.sentences[0].ents;
//console.log(entities);

export default function VoiceControlledFormBorges() {
  const [formData, setFormData] = useState({ title: '', description: '', interpretation: '' });
  const [initialFormData, setInitialFormData] = useState({ title: '', description: '', interpretation: '' });
  const [focusedField, setFocusedField] = useState('title'); // 🧠 Will be replaced by transcript-derived focus
  const [browserSupported, setBrowserSupported] = useState(true);
  const [cursorPositions, setCursorPositions] = useState({ title: 0, description: 0, interpretation: 0 });
  const [submitted, setSubmitted] = useState(false);
  const [formModified, setFormModified] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingEnabled] = useState(true); // Always enabled, no setter needed
  const [isStopping, setIsStopping] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [isEditMode, setIsEditMode] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [existingRecordingUrl, setExistingRecordingUrl] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const [micStatus, setMicStatus] = useState(null);

  const { confirm, ConfirmModal } = useConfirm();

  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { id } = useParams(); // Get the form ID from URL parameters

  const [isSubmitting, setIsSubmitting] = useState(false);
  const delay = (ms) => new Promise((res) => setTimeout(res, ms));
   

  const checkMicPermission = async () => {
    if (navigator.permissions) {
      try {
        const incomingStatus = await navigator.permissions.query({
          name: "microphone",
        });
        return incomingStatus.state; // "granted" | "denied" | "prompt"
      } catch (e) {
        console.error(e);
      }
    }
    return null; // fallback: permissions API not supported
  };

  const requestMicAccess = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // stop stream immediately to avoid locking the mic
      stream.getTracks().forEach((t) => t.stop());
      return "granted";
    } catch (err) {
        if (err.name === "NotAllowedError") return "denied";
          return "error";
        }
    };


  // Reset form to empty state
  const resetFormToNew = useCallback(() => {
    console.log('🔄 Resetting form to new state');
    setIsEditMode(false);
    setIsLoading(false);
    setCanEdit(true);
    setSubmitError('');
    setSubmitted(false);
    setExistingRecordingUrl(null);
    
    const emptyFormData = { title: '', description: '', interpretation: '' };
    setFormData(emptyFormData);
    setInitialFormData(emptyFormData);
    
    setFormModified(false);
    setCursorPositions({ title: 0, description: 0, interpretation: 0 });
    setFocusedField('title');
  }, []);

  // Reset form when switching to new form mode (no ID) or when reset param is present
  useEffect(() => {
    if (!id) {
      resetFormToNew();
    }
  }, [id, resetFormToNew]);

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
  //console.log('Current user ID:', userId);
  const recordingSessionId = (() => {
    const existing = localStorage.getItem("session_id");
    if (existing) return existing;
    const newId = `${new Date().toISOString().replace(/[-:]/g, "_")}_${uuidv4()}`;
    localStorage.setItem("session_id", newId);
    return newId;
  })();

  const { audioURL, startRecording, stopRecording, getAudioBlob } = useAudioRecorder(userId, recordingSessionId);

  // Fetch form data if in edit mode
  useEffect(() => {
    if (id) {
      setIsEditMode(true);
      setIsLoading(true);

      const fetchFormData = async () => {
        try {
          const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:9500';
          const data = await authenticatedFetchJson(`${apiBase}/context-sheets/${id}`, {}, logout);
          
          console.log('Fetched form data:', data);

          // Use the can_edit flag from the API response
          setCanEdit(data.can_edit);

          const loadedFormData = {
            title: data.title || '',
            description: data.description || '',
            interpretation: data.interpretation || '',
            ner_description: data.annotated_description || '',
            ner_interpretation: data.annotated_interpretation || '',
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
                  const audioResponse = await authenticatedFetch(`${apiBase}/recordings/${recordingFilename}`, {}, logout);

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
  }, [id]);

  // Separate cleanup effect for existingRecordingUrl
  useEffect(() => {
    return () => {
      if (existingRecordingUrl && existingRecordingUrl.startsWith('blob:')) {
        URL.revokeObjectURL(existingRecordingUrl);
      }
    };
  }, [existingRecordingUrl]);

  const fieldRefs = {
    title: useRef(null),
    description: useRef(null),
    interpretation: useRef(null),
  };

  useEffect(() => {
    // WebSocket ASR doesn't depend on browser support for speech recognition
    setBrowserSupported(true);
    
    // Log audio support information for debugging
    logAudioSupportInfo();
  }, []);

  // Track form changes to detect unsaved work
  useEffect(() => {
    // Check if any field has content (meaning the form was modified)
    const isModified = Object.values(formData).some(value => value.trim() !== "");
    setFormModified(isModified);
  }, [formData]);

  const moveFocus = useCallback((direction) => {
    const fieldNames = ['title', 'description', 'interpretation'];
    const currentIndex = fieldNames.indexOf(focusedField);
    const newIndex = currentIndex + direction;
    if (newIndex >= 0 && newIndex < fieldNames.length) {
      setFocusedField(fieldNames[newIndex]);
    }
  }, [focusedField]);
  
  // 🎯 Apply actual focus when transcript determines current field
  useEffect(() => {
    if (fieldRefs[focusedField]?.current) {
      fieldRefs[focusedField].current.focus();
    }
  }, [focusedField]);

  const clearField = useCallback(() => {
    setFormData((prev) => ({ ...prev, [focusedField]: "" }));
    setCursorPositions((prev) => ({ ...prev, [focusedField]: 0 }));
  }, [focusedField]);

  const handleSubmit = useCallback(async (e) => {
    if (e) e.preventDefault();
    setSubmitError('');
    const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:9500';
    try {

      setIsSubmitting(true);
      await delay(2500);
      let body;
      body = new FormData();
     if(formData.title==null || formData.title.length==0){
        setErrorMessage("Please fill in the context number");
        return;

     }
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
      const response = await authenticatedFetch(endpoint, {
        method,
        body,
      }, logout);

      if (!response.ok) throw new Error('Failed to submit form');

      setSubmitted(true);
      setFormModified(false);

      setTimeout(() => {
        navigate('/');
        // if (isEditMode) {
        //   // Return to the forms list
        //   navigate('/');
        // } else {
        //   // Clear the form for a new entry
        //   setFormData({ title: '', description: '' });
        //   setCursorPositions({ title: 0, description: 0 });
        //   setSubmitted(false);
        // }
      }, 2000);
    } catch (err) {
      setSubmitError('Submission failed: ' + err.message);
    } finally{
      setIsSubmitting(false);
    }
  }, [formData, audioURL, isRecording, stopRecording, getAudioBlob, isEditMode, id, navigate]);

  const handleInputChange = useCallback((e, field) => {
    const { value } = e.target;
    setFormData((prev) => ({ ...prev, [field]: value }));

    // Update formModified based on actual changes from initial state
    const updatedFormData = { ...formData, [field]: value };
    const hasChanged =
      updatedFormData.title !== initialFormData.title ||
      updatedFormData.description !== initialFormData.description ||
      updatedFormData.interpretation !== initialFormData.interpretation;

    setFormModified(hasChanged);
  }, [formData, initialFormData]);

  const handleCursorPosition = useCallback((e, field) => {
    const cursorPos = e.target.selectionStart;
    setCursorPositions((prev) => ({ ...prev, [field]: cursorPos }));
  }, []);

  // 🎯 Simple field update from ASR - insert at cursor position instead of appending
  const handleFieldUpdate = useCallback((fieldName, newValue, newCursorPosition) => {
    console.log(`📝 Borges ASR updating ${fieldName}: "${newValue}" at cursor position ${newCursorPosition}`);
    
    // The newValue from the hook already includes the insertion and cleaning, so we can use it directly
    setFormData((prev) => ({ ...prev, [fieldName]: newValue }));

    // Update form modification status
    const updatedFormData = { ...formData, [fieldName]: newValue };
    const hasChanged =
      updatedFormData.title !== initialFormData.title ||
      updatedFormData.description !== initialFormData.description ||
      updatedFormData.interpretation !== initialFormData.interpretation;

    setFormModified(hasChanged);

    // Position cursor after inserted text and keep it visible (don't scroll to end)
    setTimeout(() => {
      const fieldElement = fieldRefs[fieldName]?.current;
      if (fieldElement) {
        // Ensure cursor position is within bounds
        const safeCursorPos = Math.max(0, Math.min(newValue.length, newCursorPosition));
        
        // Set cursor position after the inserted text
        fieldElement.setSelectionRange(safeCursorPos, safeCursorPos);
        setCursorPositions((prev) => ({ ...prev, [fieldName]: safeCursorPos }));
        
        // Keep cursor visible - scroll to show cursor position, not the end
        if (fieldElement.tagName === 'TEXTAREA') {
          // For textareas, calculate scroll position to show cursor
          // Use a simple approach: scroll to show the line containing the cursor
          const textBeforeCursor = newValue.substring(0, safeCursorPos);
          const linesBeforeCursor = (textBeforeCursor.match(/\n/g) || []).length;
          const lineHeight = parseInt(window.getComputedStyle(fieldElement).lineHeight) || 20;
          // Scroll to center the cursor line in the viewport
          const scrollTop = Math.max(0, (linesBeforeCursor * lineHeight) - (fieldElement.clientHeight / 2));
          fieldElement.scrollTop = scrollTop;
        }
        
        // For inputs, scroll horizontally to show cursor
        if (fieldElement.tagName === 'INPUT') {
          // Create a temporary span to measure character width more accurately
          const tempSpan = document.createElement('span');
          tempSpan.style.visibility = 'hidden';
          tempSpan.style.position = 'absolute';
          tempSpan.style.font = window.getComputedStyle(fieldElement).font;
          tempSpan.textContent = newValue.substring(0, safeCursorPos);
          document.body.appendChild(tempSpan);
          const cursorX = tempSpan.offsetWidth;
          document.body.removeChild(tempSpan);
          
          // Scroll to center the cursor in the viewport
          const scrollLeft = Math.max(0, cursorX - (fieldElement.clientWidth / 2));
          fieldElement.scrollLeft = scrollLeft;
        }
      }
    }, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData, initialFormData]);

  // Store stopWebSocketListening in a ref to avoid circular dependency
  const stopListeningRef = useRef();

  // Handle submit form command
  const handleSubmitCommand = useCallback(() => {
    // Stop listening first to prevent interference
    if (stopListeningRef.current) {
      stopListeningRef.current();
    }
    handleSubmit();
  }, [handleSubmit]);

  // 🎯 Execute commands detected by ASR
  const executeDetectedCommands = useCallback((commands) => {
    const uniqueCommands = [...new Set(commands)]; // Remove duplicates
    
    for (const command of uniqueCommands) {
      console.log(`🚀 Executing command: "${command}"`);
      
      switch (command) {
        case 'next input':
          moveFocus(1);
          break;
        case 'previous input':
          moveFocus(-1);
          break;
        case 'clear input':
        case 'clearinput':
          clearField();
          break;
        case 'submit form':
        case 'submit input':
          handleSubmitCommand();
          break;
      }
    }
  }, [moveFocus, clearField, handleSubmitCommand]);

  const{
    warningBg, 
    warning,
    transcript, 
    listening, 
    startListening: startWebSocketListening, 
    stopListening: stopWebSocketListening,
    resetTranscript
  } = useWebSocketASRBorges({ 
    currentField: focusedField,
    currentFieldValue: formData[focusedField] || '',
    currentCursorPosition: cursorPositions[focusedField] || 0,
    onFieldUpdate: handleFieldUpdate,
    onCommands: executeDetectedCommands,
  });

  // Store the stopWebSocketListening function in the ref
  useEffect(() => {
    stopListeningRef.current = stopWebSocketListening;
  }, [stopWebSocketListening]);

  // 🧹 Clear transcript when form is successfully submitted to prevent "submit form" command from sticking
  useEffect(() => {
    if (submitted) {
      resetTranscript();
    }
  }, [submitted, resetTranscript]);


  // Handler for listening toggle
  const handleListeningToggle = async () => {
    setErrorMessage(""); // clear previous errors

    let permission = await checkMicPermission();
   
    if (permission === "granted") {
      setMicStatus("Mic granted");
      //return callASR_API();
    }

    if (permission === "denied") {
      setMicStatus("Mic denied");
      return setErrorMessage("Microphone access is blocked. Enable it in browser settings.");
    }

    // permission === "prompt" OR permissions API not supported
    const result = await requestMicAccess();

    if (result === "granted") {
      setMicStatus("Mic granted after prompt");
      //return callASR_API();
    } else {
      setMicStatus("Mic denied");
      return setErrorMessage("Microphone permission denied.");
    }

    if (listening) {
       // Already recording: show confirmation modal
      const confirmed = await confirm("Do you want to stop recording?");
      if (confirmed) {
        stopRecording();
        setIsRecording(false);
       
        // else do nothing, recording continues
        setIsStopping(true);
        // Flush remaining text before stopping (will be handled by stopListening)
        stopWebSocketListening();
    }
      if (recordingEnabled && isRecording) {
       
        await stopRecording();
        setIsRecording(false);
      }
      setIsStopping(false);
    } else {
      try {
        await startWebSocketListening();
      if (recordingEnabled && !isRecording) {
        startRecording();
        setIsRecording(true);
        }
      } catch (error) {
        setErrorMessage("Speech recognition is currently unavailable. Please try again later.");
        console.error("Failed to start Borges WebSocket ASR:", error);
      }
    }
  };

  // If listening is stopped by other means, also stop recording if enabled
  useEffect(() => {
    if (!listening && isRecording) {
      stopRecording();
      setIsRecording(false);
    }
    // eslint-disable-next-line
  }, [listening]);

  // Expose functions globally for Header component
  useEffect(() => {
    window.resetVoiceForm = resetFormToNew;
    window.checkUnsavedChanges = () => hasUnsavedChanges;
    
    return () => {
      delete window.resetVoiceForm;
      delete window.checkUnsavedChanges;
    };
  }, [resetFormToNew, hasUnsavedChanges]);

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
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 "
              />
            </div>
          ))}
  
           <button type="submit" disabled={isSubmitting}
            className="bg-blue-500 text-white 
              px-4 py-2 rounded-md hover:bg-blue-600 
              focus:outline-none 
              focus:ring-2 
              focus:ring-blue-500 mr-2"
            >
              {isSubmitting ? "Submitting..." : "Submit"}
            </button>
        </form>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <h2 className="text-xl font-semibold mb-6">        

        {isEditMode ? 'Edit Context Sheet' : 'New Context Sheet'}
      </h2>
      
      {errorMessage && (
        <div className="bg-red-500 rounded py-2 px-2 mb-2 text-white">
          {errorMessage}
          {/* {micStatus} */}
        </div>
      )}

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

     

      {submitError && (
        <div className="mb-4 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative" role="alert">
          <span className="block sm:inline">{submitError}</span>
        </div>
      )}

      {/* Show recording controls if editable */}
      {(!isEditMode || (isEditMode && canEdit)) && (
        <>
          {/* Listening toggle button with mic icon */}
          <div className="flex flex-wrap gap-2 mb-2 items-center justify-center">
            {/* <button
              type="button"
              onClick={handleListeningToggle}
              disabled={isStopping}
              className={`w-12 h-12 flex items-center justify-center rounded-full p-0 focus:outline-none focus:ring-2 transition-colors duration-200 ${listening ? 'bg-green-600 text-white' : 'bg-gray-300 text-gray-700 hover:bg-gray-400'
                } ${isStopping ? 'opacity-50 cursor-not-allowed' : ''}`}
              aria-pressed={listening}
              aria-label={listening ? 'Stop Listening' : 'Start Listening'}
            >
              <Mic size={24} />             
            </button> */}
            <span className="text-md">Press the microphone to start recording</span>
            <button
                type="button"
                onClick={handleListeningToggle}
                disabled={isStopping}
                className={`relative flex items-center justify-center w-16 h-16 rounded-full text-white shadow-lg transition-all duration-300 
                            ${listening ? 'bg-green-100 text-green-700 hover:bg-green-200 hover:text-green-800' : 'bg-green-500 hover:bg-green-600'} 
                            ${isStopping ? 'btn-icon-disabled' : 'hover:scale-[1.05] active:scale-[0.95]'}`}
                aria-pressed={listening}
                aria-label={listening ? 'Stop Listening' : 'Start Listening'}
              >
                <Mic size={24} />
            </button> 
           
            {warning && (
                 <div className={`bg-red-${warningBg?100:500} rounded py-2 px-2 mb-2 text-${warningBg?'black':'white'}`}>
                {warning}
              </div>
              )
            }

          </div>

        </>
      )}
      {(!isEditMode || (isEditMode && canEdit)) && (
        <div className="mt-4 pb-2 rounded-lg">
          <p className="font-medium hidden">Current field: <span className="text-blue-600">{focusedField}</span></p>
          <p className="font-medium hidden">Cursor position: <span className="text-blue-600">{cursorPositions[focusedField]}</span></p>
          <p className="mt-2 hidden"><strong>Transcript:</strong> <span className="italic">{transcript}</span></p>
          <div className="my-4 w-full max-w-md md:max-w-lg lg:max-w-xl mx-auto 
            bg-blue-50 border border-blue-200 rounded-lg p-5">
            <p className="text-sm font-medium text-gray-900 mb-3">
              Voice Commands
            </p>

            <ol className="space-y-2 text-sm text-gray-700">
              <li className="flex gap-2">
                <span className="text-gray-400">•</span>
                <span>"next input" - Move to the next input</span>
              </li>
              <li className="flex gap-2">
                <span className="text-gray-400">•</span>
                <span>"previous input" - Move to the previous input</span>
              </li>
              <li className="flex gap-2">
                <span className="text-gray-400">•</span>
                <span>"clear input" - Clear the current field</span>
              </li>
              <li className="flex gap-2">
                <span className="text-gray-400">•</span>
                <span>"submit form" or "submit input" - Submit the form</span>
              </li>
            </ol>
          </div>

            {/* <div className="my-4 w-full max-w-md md:max-w-lg lg:max-w-xl mx-auto 
                bg-yellow-50 border border-yellow-100 rounded-xl
                p-5 shadow-lg ">
                <p className="text-sm font-semibold text-yellow-900 mb-2">
                  Voice Commands:
                </p>
                <ul className="list-none pl-5 text-sm text-yellow-800 space-y-1">
                  <li>"next input" - Move to the next input</li>
                  <li>"previous input" - Move to the previous input</li>
                  <li>"clear input" - Clear the current field</li>
                  <li>"submit form" or "submit input" - Submit the form</li>
                </ul>
              </div> */}
         </div> 
      )}

      <form onSubmit={handleSubmit} className="bg-white shadow-md rounded-lg p-6 mb-2">
        <div className="mb-2">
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
                ? 'border border-slate-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-300'
                : 'border-gray-300'
              } rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${isEditMode && !canEdit ? 'bg-gray-100' : ''
              } `}  //${listening ? 'pointer-events-none' : ''} 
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
                ? 'border border-slate-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-300'
                : 'border-gray-300'
              } rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${isEditMode && !canEdit ? 'bg-gray-100' : ''
              } `}  //${listening ? 'pointer-events-none' : ''} 
          />
        </div>

         {isEditMode && (
            <div className="mb-4 ">
                <Collapse title="Annotated description">               
                    <NEResponse
                      text={annotatedDescrText}
                      //text={formData.ner_description} TODO when endpoint is ready
                      entities={entities}
                      palette={palette}
                    />            
                </Collapse>
            </div>
        )}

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
                ? 'border border-slate-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-300'
                : 'border-gray-300'
              } rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${isEditMode && !canEdit ? 'bg-gray-100' : ''
              } `}  //${listening ? 'pointer-events-none' : ''} 
          />
        </div>

        {isEditMode && (
            <div className="mb-4 ">
                <Collapse title="Annotated interpretation">
                  <NEResponse
                      text={annotatedInterpText}
                      //text={formData.ner_interpretation} TODO when endpoint is ready
                      entities={entities}
                      palette={palette}
                    />   
                </Collapse>
            </div>
        )}

        {/* Here starts the buttons area */}
        <div className="mt-10">
          <button
              type="button"
              onClick={() => navigate('/')}
              className="ml-2 bg-white text-gray-800 font-bold rounded border-b-2 border-b-yellow-500 hover:border-yellow-600 
              hover:bg-yellow-500 hover:text-white shadow-md py-2 px-6 inline-flex items-center mb-4">
             <span class="mr-2">Cancel</span>
            <CircleX size="18"/>
          </button>
          <button
            type="submit"
            disabled={isSubmitting || (isEditMode && !canEdit)}
            className={`mx-2 mb-2 bg-white text-gray-800 font-bold rounded border-b-2 border-b-green-500 hover:border-green-600 hover:bg-green-500 hover:text-white shadow-md py-2 px-6 inline-flex items-center">
              ${
                isSubmitting || (isEditMode && !canEdit)
                  ? 'opacity-50 cursor-not-allowed'
                  : 'hover:bg-blue-600'
              }`}
          >
             <span class="flex items-center ">{isSubmitting? 'Submitting...': isEditMode ? 'Save': 'Submit'} <Save size="18" className="mx-2" /> </span>
          </button>

        {submitted && (
          <div className="ml-2 mb-6 bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded relative" role="alert">
            <strong className="font-bold">Success!</strong>
            <span className="block sm:inline"> Your form has been {isEditMode ? 'updated' : 'submitted'} successfully.</span>
          </div>
        )}
       {isSubmitting && (
            <p style={{ marginTop: "10px" }}>
              Please wait, we’re processing your request...
            </p>
          )}

         
        {isEditMode && (
          <>
            {/* <button
              type="button"
              onClick={() => navigate('/')}
              className="bg-gray-500 text-white px-4 py-2 rounded-md hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-500 mr-2"
            >
              Cancel
            </button> */}

            {canEdit && (
              <button
                type="button"
                onClick={async () => {
                  const confirmed = window.confirm("Are you sure you want to delete this?");
                  if (!confirmed) return;

                  try {
                    const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:9500';
                    const response = await authenticatedFetch(`${apiBase}/context-sheets/${id}`, {
                      method: 'DELETE'
                    }, logout);

                    if (!response.ok) {
                      throw new Error(`Server error: ${response.status}`);
                    }

                    // Navigate back to main page after successful deletion
                    navigate('/');
                  } catch (error) {
                    console.error('API call failed:', error);
                    alert('Failed to delete. Please try again.');
                  }
                }}
                className="bg-white text-gray-800 font-bold rounded border-b-2 border-b-red-500 hover:border-red-600 
                hover:bg-red-500 hover:text-white shadow-md py-2 px-6 inline-flex items-center mb-4"
              >
                <span class="mr-2">Delete</span>
                <Trash2 size="18"/>
              </button>
            )}
            <Export ids={id} />
          </>
        )}
        </div>
      </form>

      {/* Add the audio playback section */ }
      {isEditMode && existingRecordingUrl && (
        <div className="bg-white shadow-md rounded-lg p-6 mb-6 mt-6">
          <h3 className="text-lg font-medium text-gray-800 mb-2">Existing Recording</h3>
          <p className="text-sm text-gray-600 mb-2">
            {canEdit
              ? "This context sheet has an audio recording attached. You can listen to it below:"
              : "This context sheet has an audio recording attached, but only the creator can play it."}
          </p>
          {canEdit ? (
            <>
              <div className="w-full max-w-auto rounded-xl border border-gray-200 bg-white shadow-sm p-4 flex items-center gap-4">
                {/* Icon / Visual */}
                <div className="w-10 h-10 flex items-center justify-center rounded-full bg-gray-100 text-green-600"><Headphones size="20"/></div>
                <audio
                  controls
                  src={existingRecordingUrl}
                  className="w-full accent-green-500"
                  controlsList="nodownload"
                  onError={(e) => {
                    console.error("Audio playback error:", e);
                    // setSubmitError("Failed to load the audio recording. Please try refreshing the page.");
                  }}
                />
              </div>
              <a href={existingRecordingUrl}                
                download
              //  className="mt-2 bg-gray-100 border border-gray-300 text-black px-3 py-1 rounded text-sm shadow-sm hover:bg-gray-200 inline-flex items-center gap-1"
              className="mt-2 bg-white text-gray-800 font-bold rounded border-b-2 border-b-blue-500 hover:border-blue-600 
                  hover:bg-blue-500 hover:text-white shadow-md py-2 px-6 inline-flex items-center mb-4">Download Audio</a>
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
        <div className="w-full max-w-auto rounded-xl border border-gray-200 bg-white shadow-sm p-4 gap-4 ">
          <p className="text-md font-medium text-gray-600 mb-1">Current Recording:</p>
          <audio controls src={audioURL} className="w-full accent-green-500" />
        </div>
       )} 

       <ConfirmModal />
    </div>
  );
}

