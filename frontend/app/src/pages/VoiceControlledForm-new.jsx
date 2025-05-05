// === VoiceControlledForm.jsx ===

import React, { useState, useRef, useEffect } from "react";
import SpeechRecognition, { useSpeechRecognition } from "react-speech-recognition";
import { useFormContext } from "../context/FormContext";
import { useAudioRecorder } from "../hooks/useAudioRecorder";
import { v4 as uuidv4 } from "uuid";

export default function VoiceControlledForm() {
  const [formData, setFormData] = useState({ field1: "", field2: "", field3: "", field4: "" });
  const [focusedField, setFocusedField] = useState("field1");
  const [cursorPositions, setCursorPositions] = useState({ field1: 0, field2: 0, field3: 0, field4: 0 });
  const [submitted, setSubmitted] = useState(false);
  const [browserSupported, setBrowserSupported] = useState(true);

  const { addFormSubmission } = useFormContext();

  const userId = 1; // Replace with dynamic user ID from auth
  const [recordingSessionId, setRecordingSessionId] = useState(() => {
    const existing = localStorage.getItem("session_id");
    if (existing) return existing;
    const newId = `${new Date().toISOString().replace(/[-:]/g, "_")}_${uuidv4()}`;
    localStorage.setItem("session_id", newId);
    return newId;
  });

  const { audioURL, startRecording, stopRecording } = useAudioRecorder(userId, recordingSessionId);

  const fieldRefs = {
    field1: useRef(null),
    field2: useRef(null),
    field3: useRef(null),
    field4: useRef(null),
  };

  const commands = [
    {
      command: "next field",
      callback: () => {
        resetTranscript();
        moveFocus(1);
      },
    },
    {
      command: "previous field",
      callback: () => {
        resetTranscript();
        moveFocus(-1);
      },
    },
    {
      command: "clearfield",
      callback: () => clearField(),
    },
    {
      command: "submit form",
      callback: () => handleSubmit(),
    },
    {
      command: "*",
      callback: (spokenText) => updateField(spokenText),
    },
  ];

  const { transcript, listening, resetTranscript } = useSpeechRecognition({ commands });

  useEffect(() => {
    if (!SpeechRecognition.browserSupportsSpeechRecognition()) {
      setBrowserSupported(false);
    }
  }, []);

  const moveFocus = (direction) => {
    const fields = Object.keys(fieldRefs);
    const currentIndex = fields.indexOf(focusedField);
    const newIndex = currentIndex + direction;
    if (newIndex >= 0 && newIndex < fields.length) {
      setFocusedField(fields[newIndex]);
      fieldRefs[fields[newIndex]].current.focus();
    }
  };

  const clearField = () => {
    setFormData((prev) => ({ ...prev, [focusedField]: "" }));
    setCursorPositions((prev) => ({ ...prev, [focusedField]: 0 }));
  };

  const handleInputChange = (e, field) => {
    const { value } = e.target;
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleCursorPosition = (e, field) => {
    const cursorPos = e.target.selectionStart;
    setCursorPositions((prev) => ({ ...prev, [field]: cursorPos }));
  };

  const updateField = (text) => {
    if (!text || ["next field", "previous field", "clearfield", "submit form"].includes(text.toLowerCase())) return;

    setFormData((prev) => {
      const currentValue = prev[focusedField];
      const cursorPos = cursorPositions[focusedField];

      const needsSpaceBefore = cursorPos > 0 && currentValue[cursorPos - 1] !== ' ';
      const needsSpaceAfter = cursorPos < currentValue.length && currentValue[cursorPos] !== ' ';

      const insertText = `${needsSpaceBefore ? ' ' : ''}${text}${needsSpaceAfter ? ' ' : ''}`;

      const newValue =
        currentValue.substring(0, cursorPos) + insertText + currentValue.substring(cursorPos);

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
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    stopRecording();

    addFormSubmission(formData);

    await fetch("http://localhost:9500/convert-to-mp3", {
      method: "POST",
      body: new URLSearchParams({
        session_id: recordingSessionId,
        user_id: userId,
      }),
    });

    localStorage.removeItem("session_id");
    setRecordingSessionId(null);
    setSubmitted(true);

    setTimeout(() => {
      setFormData({ field1: "", field2: "", field3: "", field4: "" });
      setCursorPositions({ field1: 0, field2: 0, field3: 0, field4: 0 });
      setSubmitted(false);
    }, 3000);
  };

  if (!browserSupported) {
    return <p>Speech recognition is not supported in your browser.</p>;
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <h2 className="text-3xl font-bold mb-6 text-center">Voice Controlled Form</h2>

      {submitted && (
        <div className="mb-6 bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded relative">
          <strong className="font-bold">Success!</strong> Form submitted.
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white shadow-md rounded-lg p-6 mb-6">
        {Object.keys(formData).map((field, index) => (
          <div key={index} className="mb-4">
            <label htmlFor={field} className={`block mb-2 ${focusedField === field ? 'text-blue-600 font-bold' : 'text-gray-700'}`}>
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
                focusedField === field ? 'border-blue-500 ring-2 ring-blue-200' : 'border-gray-300'
              } rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500`}
            />
          </div>
        ))}

        <button
          type="submit"
          className="bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          Submit
        </button>
      </form>

      <div className="flex flex-col gap-4 mb-6">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => SpeechRecognition.startListening({ continuous: true })}
            className={`px-4 py-2 rounded-md focus:outline-none focus:ring-2 ${
              listening ? 'bg-green-500 text-white' : 'bg-blue-500 text-white hover:bg-blue-600'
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
            onClick={resetTranscript}
            className="bg-gray-500 text-white px-4 py-2 rounded-md hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-500"
          >
            Reset
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={startRecording}
            className="bg-purple-600 text-white px-4 py-2 rounded-md hover:bg-purple-700"
          >
            Start Recording
          </button>

          <button
            onClick={stopRecording}
            className="bg-pink-600 text-white px-4 py-2 rounded-md hover:bg-pink-700"
          >
            Stop Recording
          </button>
        </div>

        {audioURL && (
          <div className="mt-4">
            <p className="text-sm font-medium text-gray-600 mb-1">Playback:</p>
            <audio controls src={audioURL} />
          </div>
        )}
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
