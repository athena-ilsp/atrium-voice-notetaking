import React, { useState, useCallback, useMemo } from "react";
import { useWebSocketASR } from "../hooks/useWebSocketASR";
import { Mic } from 'lucide-react';

export default function ASRTestPage() {
  const [testLog, setTestLog] = useState([]);

  // Log function to track what's happening
  const addToLog = useCallback((message) => {
    const timestamp = new Date().toLocaleTimeString();
    setTestLog(prev => [...prev, `[${timestamp}] ${message}`]);
  }, []);

  // Simple commands for testing
  const commands = useMemo(() => [
    {
      command: "test command",
      callback: () => {
        addToLog("✅ COMMAND EXECUTED: test command");
      },
    },
    {
      command: "clear log",
      callback: () => {
        setTestLog([]);
        addToLog("🧹 Log cleared");
      },
    },
    {
      command: "*", // Wildcard to capture all speech
      callback: (spokenText) => {
        addToLog(`🗣️ WILDCARD SPEECH: "${spokenText}"`);
      },
    },
  ], [addToLog]);

  // Custom onTranscription callback to log raw transcriptions
  const onTranscription = useCallback((transcript) => {
    addToLog(`📝 RAW TRANSCRIPTION: "${transcript}"`);
  }, [addToLog]);

  const { 
    transcript, 
    listening: asrListening, 
    resetTranscript, 
    startListening: startWebSocketListening, 
    stopListening: stopWebSocketListening 
  } = useWebSocketASR({ commands, onTranscription });

  // Handler for listening toggle
  const handleListeningToggle = async () => {
    if (asrListening) {
      addToLog("🛑 Stopping ASR...");
      stopWebSocketListening();
    } else {
      try {
        addToLog("🎤 Starting ASR...");
        await startWebSocketListening();
      } catch (error) {
        addToLog(`❌ Failed to start ASR: ${error.message}`);
      }
    }
  };

  const clearTranscript = () => {
    resetTranscript();
    addToLog("🧹 Transcript cleared");
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <h1 className="text-3xl font-bold mb-6 text-center">WebSocket ASR Test Page</h1>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Controls Panel */}
        <div className="bg-white shadow-md rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Controls</h2>
          
          {/* Listening toggle button */}
          <div className="flex items-center gap-4 mb-4">
            <button
              type="button"
              onClick={handleListeningToggle}
              className={`w-16 h-16 flex items-center justify-center rounded-full p-0 focus:outline-none focus:ring-2 transition-colors duration-200 ${
                asrListening 
                  ? 'bg-green-600 text-white' 
                  : 'bg-gray-300 text-gray-700 hover:bg-gray-400'
              }`}
              aria-pressed={asrListening}
              aria-label={asrListening ? 'Stop Listening' : 'Start Listening'}
            >
              <Mic size={32} />
            </button>
            <div>
              <p className="font-medium">
                Status: <span className={asrListening ? 'text-green-600' : 'text-red-600'}>
                  {asrListening ? 'Listening' : 'Stopped'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex gap-2 mb-4">
            <button
              onClick={clearTranscript}
              className="bg-gray-500 text-white px-4 py-2 rounded-md hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-gray-500"
            >
              Clear Transcript
            </button>
            <button
              onClick={() => setTestLog([])}
              className="bg-red-500 text-white px-4 py-2 rounded-md hover:bg-red-600 focus:outline-none focus:ring-2 focus:ring-red-500"
            >
              Clear Log
            </button>
          </div>

          {/* Current transcript */}
          <div className="mb-4">
            <h3 className="font-medium mb-2">Current Transcript:</h3>
            <div className="bg-gray-100 p-3 rounded border min-h-[50px]">
              <p className="italic">{transcript || 'No transcript yet...'}</p>
            </div>
          </div>

          {/* Test commands */}
          <div className="bg-blue-50 p-3 rounded border">
            <h3 className="font-medium mb-2">Test Commands:</h3>
            <ul className="text-sm text-gray-700">
              <li>• Say "test command" to trigger a command</li>
              <li>• Say "clear log" to clear the log</li>
              <li>• Say anything else to test wildcard speech</li>
            </ul>
          </div>
        </div>

        {/* Log Panel */}
        <div className="bg-white shadow-md rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-4">Debug Log</h2>
          <div className="bg-black text-green-400 p-4 rounded font-mono text-sm h-96 overflow-y-auto">
            {testLog.length === 0 ? (
              <p className="text-gray-500">No log entries yet...</p>
            ) : (
              testLog.map((entry, index) => (
                <div key={index} className="mb-1">
                  {entry}
                </div>
              ))
            )}
          </div>
          <p className="text-xs text-gray-500 mt-2">
            Total entries: {testLog.length}
          </p>
        </div>
      </div>

      {/* Instructions */}
      <div className="mt-8 bg-yellow-50 border border-yellow-200 rounded-lg p-4">
        <h3 className="font-medium text-yellow-800 mb-2">How to Test:</h3>
        <ol className="list-decimal list-inside text-sm text-yellow-700 space-y-1">
          <li>Click the microphone button to start listening</li>
          <li>Say something and watch the log for duplicate entries</li>
          <li>Try the test commands to see how they're processed</li>
          <li>Look for patterns in the raw transcription vs processed speech</li>
          <li>Check if the same transcription appears multiple times</li>
        </ol>
      </div>
    </div>
  );
} 