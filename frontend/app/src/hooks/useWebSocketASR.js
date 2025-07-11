import { useEffect, useRef, useState, useCallback } from "react";

export function useWebSocketASR({ 
  currentField = 'title',
  currentFieldValue = '',
  onFieldUpdate,
  onCommands,
  asrOptions = {
    use_vad: true,
    vad_threshold: 0.5,
    language: 'en',
    return_full: false
  }
}) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [websocket, setWebsocket] = useState(null);
  const [audioContext, setAudioContext] = useState(null);
  const [mediaStreamSource, setMediaStreamSource] = useState(null);
  const [audioStream, setAudioStream] = useState(null);
  const [processor, setProcessor] = useState(null);
  const heartbeatRef = useRef(null); // Timer to detect ASR silence

  // 🔧 Use refs to avoid stale closure issues
  const currentFieldRef = useRef(currentField);
  const currentFieldValueRef = useRef(currentFieldValue);
  const onFieldUpdateRef = useRef(onFieldUpdate);
  const onCommandsRef = useRef(onCommands);

  // Keep refs updated
  useEffect(() => {
    currentFieldRef.current = currentField;
    currentFieldValueRef.current = currentFieldValue;
    onFieldUpdateRef.current = onFieldUpdate;
    onCommandsRef.current = onCommands;
  }, [currentField, currentFieldValue, onFieldUpdate, onCommands]);

  // Process incremental transcription chunks
  const processIncrementalTranscription = useCallback((newChunk) => {
    console.log(`🎤 New chunk: "${newChunk}"`);
    
    if (!newChunk.trim()) {
      console.log("📭 Empty chunk, skipping");
      return;
    }

    // 🔧 Get CURRENT values from refs (not stale closure)
    const currentFieldName = currentFieldRef.current;
    const currentValue = currentFieldValueRef.current;

    console.log(`📍 Processing for field: ${currentFieldName}, current value: "${currentValue}"`);

    // 1. Concatenate existing field value + new chunk
    const combinedText = currentValue + (currentValue ? ' ' : '') + newChunk;
    
    // 2. Command detection regex (case-insensitive, with optional punctuation)
    const commandRegex = /\b(next input|previous input|clear input|clearinput|submit form)[.,!?]*\b/gi;
    
    // 3. Extract commands and clean text
    const commands = [];
    let cleanedText = combinedText.replace(commandRegex, (match) => {
      const cleanCommand = match.toLowerCase().replace(/[.,!?]+$/, '');
      commands.push(cleanCommand);
      console.log(`🎯 Detected command: "${cleanCommand}"`);
      return ''; // Replace with empty string instead of space
    });
    
    // 4. Clean up extra spaces and punctuation more thoroughly
    cleanedText = cleanedText
      .replace(/\bunderscore\b/gi, '_')     // Handle special words
      .replace(/\bhashtag\b/gi, '#')
      .replace(/\s+/g, ' ')                // Multiple spaces -> single space
      .replace(/^\s+|\s+$/g, '')           // Trim start and end
      .replace(/\s+([.,!?])/g, '$1')       // Remove spaces before punctuation
      .replace(/([.,!?])\s*([.,!?])+/g, '$1'); // Remove duplicate punctuation
    
    console.log(`📝 Cleaned text: "${cleanedText}"`);
    
    // 5. 🔧 EXECUTE COMMANDS FIRST (so focus changes before field update)
    if (commands.length > 0 && onCommandsRef.current) {
      console.log(`🚀 Executing commands FIRST: ${commands.join(', ')}`);
      onCommandsRef.current(commands);
    }

    // 6. 🔧 Check if clear command was executed - if so, DON'T update field
    const hasClearCommand = commands.some(cmd => cmd === 'clear input' || cmd === 'clearinput');
    
    if (hasClearCommand) {
      console.log(`🧹 Clear command executed - skipping field update to keep field empty`);
    } else {
      // 7. Update field with cleaned text (will use CURRENT field after focus change)
      // Wait a tiny bit for focus change to take effect
      setTimeout(() => {
        const finalFieldName = currentFieldRef.current; // Get field AFTER commands executed
        console.log(`📝 Updating field: ${finalFieldName} = "${cleanedText}"`);
        
        if (onFieldUpdateRef.current) {
          onFieldUpdateRef.current(finalFieldName, cleanedText);
        }
      }, 0); // setTimeout 0 ensures commands execute first
    }
    
    // Update transcript state for display
    setTranscript(newChunk);
    
  }, []); // 🔧 Empty dependency array since we use refs

  // Get WebSocket URL from environment variables
  const getWebSocketUrl = () => {
    const wsUrl = import.meta.env.VITE_ASR_WEBSOCKET_URL || "ws://asimov.athenarc.gr:1980/ws";
    const token = import.meta.env.VITE_ASR_TOKEN || "YOUR_JWT_TOKEN_HERE";
    return `${wsUrl}?token=${token}`;
  };

  // Initialize WebSocket connection
  const initializeWebSocket = useCallback(() => {
    const ws = new WebSocket(getWebSocketUrl());

    ws.onopen = () => {
      console.log("WebSocket connected for ASR");
      setWebsocket(ws);
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.transcription !== undefined) {
          // Reset heartbeat - server is responding
          if (heartbeatRef.current) {
            clearTimeout(heartbeatRef.current);
          }
          heartbeatRef.current = setTimeout(() => {
            console.warn("⚠️ ASR hasn't responded in 10 seconds - server may be down");
          }, 10000);

          // Handle incremental transcriptions (including empty ones)
          if (data.transcription.trim()) {
            processIncrementalTranscription(data.transcription);
          } else {
            console.log("📭 ASR returned empty transcription (silence or no speech)");
          }
        } else if (data.error) {
          console.error("ASR server error:", data.error);
        } else {
          console.log("📨 Received non-transcription message:", data);
        }
      } catch (error) {
        console.error("Error parsing WebSocket message:", error);
      }
    };

    ws.onerror = (error) => {
      console.error("WebSocket error:", error);
    };

    ws.onclose = () => {
      console.log("WebSocket connection closed");
      
      // Clear heartbeat timer since connection is closed
      if (heartbeatRef.current) {
        clearTimeout(heartbeatRef.current);
        heartbeatRef.current = null;
      }
      
      setWebsocket(null);
    };

    return ws;
  }, [processIncrementalTranscription]);

  // Start listening function
  const startListening = useCallback(async () => {
    if (isListening) return;

    try {
      // Initialize WebSocket if not already connected
      let ws = websocket;
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        ws = initializeWebSocket();
        // Wait for connection
        await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error("WebSocket connection timeout")), 5000);
          ws.onopen = () => {
            clearTimeout(timeout);
            setWebsocket(ws);
            resolve();
          };
          ws.onerror = () => {
            clearTimeout(timeout);
            reject(new Error("WebSocket connection failed"));
          };
        });
      }

      // Send initial start message with ASR options
      const startMessage = {
        voice_search: false,
        command: "start",
        type: "stream",
        use_vad: asrOptions.use_vad,
        vad_threshold: asrOptions.vad_threshold,
        return_full: asrOptions.return_full,
        language: asrOptions.language
      };
      console.log("🚀 Starting ASR with options:", startMessage);
      ws.send(JSON.stringify(startMessage));

      // Get microphone access
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setAudioStream(stream);

      // Create AudioContext with 16kHz sample rate
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
      setAudioContext(audioCtx);

      const mediaSource = audioCtx.createMediaStreamSource(stream);
      setMediaStreamSource(mediaSource);

      // Use ScriptProcessorNode (deprecated but works with ASR server)
      const scriptProcessor = audioCtx.createScriptProcessor(4096, 1, 1);
      
      scriptProcessor.onaudioprocess = (audioEvent) => {
        const audioData = audioEvent.inputBuffer.getChannelData(0);
        
        // Convert Float32 to Int16 for 16-bit PCM
        const int16Array = new Int16Array(audioData.length);
        for (let i = 0; i < audioData.length; i++) {
          int16Array[i] = Math.min(1, Math.max(-1, audioData[i])) * 0x7FFF;
        }
        
        // Convert to binary and base64
        const buffer = new ArrayBuffer(int16Array.length * 2);
        const view = new DataView(buffer);
        for (let i = 0; i < int16Array.length; i++) {
          view.setInt16(i * 2, int16Array[i], true);
        }
        const binaryData = new Uint8Array(buffer);
        const audioBase64 = btoa(String.fromCharCode.apply(null, binaryData));
        
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ audio_data: audioBase64 }));
        }
      };

      mediaSource.connect(scriptProcessor);
      scriptProcessor.connect(audioCtx.destination);
      setProcessor(scriptProcessor);

      setIsListening(true);
    } catch (error) {
      console.error("Error starting WebSocket ASR:", error);
      throw error;
    }
  }, [isListening, websocket, initializeWebSocket, asrOptions]);

  // Stop listening function
  const stopListening = useCallback(() => {
    if (!isListening) return;

    try {
      // Stop audio stream
      if (audioStream) {
        audioStream.getTracks().forEach((track) => track.stop());
        setAudioStream(null);
      }

      // Close audio context
      if (audioContext) {
        audioContext.close();
        setAudioContext(null);
      }

      // Clean up ScriptProcessor
      if (processor) {
        processor.disconnect();
        setProcessor(null);
      }

      if (mediaStreamSource) {
        mediaStreamSource.disconnect();
        setMediaStreamSource(null);
      }

      // Send stop message to WebSocket
      if (websocket && websocket.readyState === WebSocket.OPEN) {
        const stopMessage = { command: "stop" };
        websocket.send(JSON.stringify(stopMessage));
      }

      setIsListening(false);
    } catch (error) {
      console.error("Error stopping WebSocket ASR:", error);
    }
  }, [isListening, audioStream, audioContext, processor, mediaStreamSource, websocket]);

  // Reset transcript function
  const resetTranscript = useCallback(() => {
    setTranscript('');
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopListening();
      if (websocket) {
        websocket.close();
      }
    };
  }, []);

  return {
    transcript,
    listening: isListening,
    resetTranscript,
    startListening,
    stopListening,
    browserSupportsSpeechRecognition: () => true, // WebSocket ASR doesn't depend on browser support
  };
} 