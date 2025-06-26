import React, { useState, useRef, useEffect } from 'react';

export default function ASRTestOriginalPage() {
  const [isStreaming, setIsStreaming] = useState(false);
  const [status, setStatus] = useState('Waiting for user action...');
  const [transcription, setTranscription] = useState('No transcription yet.');
  
  const websocketRef = useRef(null);
  const audioContextRef = useRef(null);
  const mediaStreamSourceRef = useRef(null);
  const audioStreamRef = useRef(null);
  const processorRef = useRef(null);
  const bufferArrayRef = useRef([]);
  
  const CHUNK_SIZE = 16000; // 16 kHz * 1 second

  // Initialize WebSocket connection on component mount
  useEffect(() => {
    websocketRef.current = new WebSocket("ws://asimov.athenarc.gr:1980/ws?token=YOUR_JWT_TOKEN_HERE");

    websocketRef.current.onopen = () => {
      setStatus("WebSocket connected.");
    };

    websocketRef.current.onmessage = (event) => {
      const data = JSON.parse(event.data);
      setTranscription(data.transcription || "No transcription received.");
    };

    websocketRef.current.onerror = (error) => {
      setStatus(`WebSocket error: ${error.message}`);
    };

    websocketRef.current.onclose = () => {
      setStatus("WebSocket connection closed.");
    };

    // Cleanup on unmount
    return () => {
      if (websocketRef.current) {
        websocketRef.current.close();
      }
      stopAudioStream();
    };
  }, []);

  // Convert Float32Array to Int16Array for 16-bit PCM encoding
  const convertFloat32ToInt16 = (buffer) => {
    const len = buffer.length;
    const result = new Int16Array(len);
    for (let i = 0; i < len; i++) {
      // Convert float [-1.0, 1.0] to int16 [-32768, 32767]
      result[i] = Math.min(1, Math.max(-1, buffer[i])) * 0x7FFF;
    }
    return result;
  };

  // Convert Int16Array to raw binary data for WebSocket transmission
  const convertToBinary = (data) => {
    const buffer = new ArrayBuffer(data.length * 2); // 2 bytes per sample (16 bits)
    const view = new DataView(buffer);
    for (let i = 0; i < data.length; i++) {
      view.setInt16(i * 2, data[i], true); // true for little-endian byte order
    }
    return new Uint8Array(buffer);
  };

  // Start streaming audio from the microphone
  const startAudioStream = async () => {
    if (!websocketRef.current || websocketRef.current.readyState !== WebSocket.OPEN) {
      setStatus("WebSocket is not open. Cannot start audio stream.");
      return;
    }

    try {
      // Send initial start message
      const startMessage = {
        command: "start",
        type: "stream",
        language: "en"
      };
      websocketRef.current.send(JSON.stringify(startMessage));

      // Get microphone access
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setStatus("Microphone access granted.");
      audioStreamRef.current = stream;

      // Create a new AudioContext with a 16 kHz sample rate
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });

      mediaStreamSourceRef.current = audioContextRef.current.createMediaStreamSource(stream);

      processorRef.current = audioContextRef.current.createScriptProcessor(4096, 1, 1);
      processorRef.current.onaudioprocess = (audioEvent) => {
        const audioData = audioEvent.inputBuffer.getChannelData(0);

        // Ensure audio is 16 kHz (resampling)
        const int16Array = convertFloat32ToInt16(audioData); // Convert to 16-bit PCM
        
        // Store the audio data in bufferArray until we have 1 second of data
        bufferArrayRef.current.push(...int16Array);

        // If we have enough data for 1 second (16000 samples), send it
        if (bufferArrayRef.current.length >= CHUNK_SIZE) {
          // Get the first 16000 samples (1 second of audio)
          const chunk = bufferArrayRef.current.slice(0, CHUNK_SIZE);

          // Clear the bufferArray for the next chunk
          bufferArrayRef.current = bufferArrayRef.current.slice(CHUNK_SIZE);

          // Convert the 16-bit PCM data to raw binary format
          const binaryData = convertToBinary(chunk);

          // Send the audio chunk to the server
          const audioBase64 = btoa(String.fromCharCode.apply(null, binaryData));
          const message = { audio_data: audioBase64 };

          if (websocketRef.current && websocketRef.current.readyState === WebSocket.OPEN) {
            websocketRef.current.send(JSON.stringify(message));
          }
        }
      };

      mediaStreamSourceRef.current.connect(processorRef.current);
      processorRef.current.connect(audioContextRef.current.destination);

      setStatus("Audio streaming started.");
      setIsStreaming(true);
    } catch (error) {
      setStatus(`Error accessing microphone: ${error.message}`);
    }
  };

  // Stop streaming audio from the microphone
  const stopAudioStream = () => {
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((track) => track.stop());
      audioStreamRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }

    if (mediaStreamSourceRef.current) {
      mediaStreamSourceRef.current.disconnect();
      mediaStreamSourceRef.current = null;
    }

    // Send a stop message (optional if needed by your server)
    if (websocketRef.current && websocketRef.current.readyState === WebSocket.OPEN) {
      const stopMessage = {
        command: "stop"
      };
      websocketRef.current.send(JSON.stringify(stopMessage));
    }

    // Clear buffer
    bufferArrayRef.current = [];

    setStatus("Audio streaming stopped.");
    setIsStreaming(false);
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4">
        <div className="bg-white rounded-lg shadow-lg p-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-8">
            WebSocket Audio Streaming Client (Original)
          </h1>
          
          <div className="space-y-6">
            {/* Control Buttons */}
            <div className="flex gap-4">
              <button
                onClick={startAudioStream}
                disabled={isStreaming}
                className={`px-6 py-3 rounded-lg font-medium ${
                  isStreaming
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-green-600 text-white hover:bg-green-700'
                }`}
              >
                Start Streaming
              </button>
              
              <button
                onClick={stopAudioStream}
                disabled={!isStreaming}
                className={`px-6 py-3 rounded-lg font-medium ${
                  !isStreaming
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-red-600 text-white hover:bg-red-700'
                }`}
              >
                Stop Streaming
              </button>
            </div>

            {/* Status Display */}
            <div>
              <p className="text-lg font-semibold text-gray-700 mb-2">Status:</p>
              <pre className="bg-gray-100 p-4 rounded-lg text-sm font-mono border">
                {status}
              </pre>
            </div>

            {/* Transcription Display */}
            <div>
              <p className="text-lg font-semibold text-gray-700 mb-2">Transcription:</p>
              <pre className="bg-blue-50 p-4 rounded-lg text-sm font-mono border border-blue-200 min-h-[100px]">
                {transcription}
              </pre>
            </div>

            {/* Info */}
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <h3 className="font-semibold text-yellow-800 mb-2">📋 Original ASR Client</h3>
              <ul className="text-sm text-yellow-700 space-y-1">
                <li>• WebSocket: ws://asimov.athenarc.gr:1980/ws</li>
                <li>• Sample Rate: 16kHz</li>
                <li>• Chunk Size: 1 second (16000 samples)</li>
                <li>• Encoding: 16-bit PCM, Little Endian</li>
                <li>• This replicates the exact functionality of the HTML page provided by the ASR developer</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
} 