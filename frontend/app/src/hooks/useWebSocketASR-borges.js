import { useEffect, useRef, useState, useCallback } from "react";
import msgpack from "msgpack-lite";

export function useWebSocketASRBorges({ 
  currentField = 'title',
  currentFieldValue = '',
  onFieldUpdate,
  onCommands,
}) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [websocket, setWebsocket] = useState(null);
  const [audioContext, setAudioContext] = useState(null);
  const [mediaStreamSource, setMediaStreamSource] = useState(null);
  const [audioStream, setAudioStream] = useState(null);
  const [processor, setProcessor] = useState(null);
  const heartbeatRef = useRef(null);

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
    console.log(`🎤 Borges New chunk: "${newChunk}"`);
    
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

  // Get Borges WebSocket URL with authentication
  const getWebSocketUrl = () => {
    const wsUrl = import.meta.env.VITE_ASR_API_URL || "ws://borges.ilsp.gr:8080/api/asr-streaming";
    const apiKey = import.meta.env.VITE_ASR_TOKEN || "public_token";
    // Authenticate using URL parameter as per Borges documentation
    return `${wsUrl}?auth_id=${apiKey}`;
  };

  // Initialize WebSocket connection for Borges
  const initializeWebSocket = useCallback(() => {
    const ws = new WebSocket(getWebSocketUrl());
    ws.binaryType = 'arraybuffer'; // Important for msgpack

    ws.onopen = () => {
      console.log("Borges WebSocket connected for ASR");
      setWebsocket(ws);
    };

    ws.onmessage = (event) => {
      try {
        // Decode msgpack message
        const data = msgpack.decode(new Uint8Array(event.data));
        
        if (data.type === "Word") {
          console.log("🎯 Received Word:", data); // Debug: Log all Word messages
          
          // Reset heartbeat - server is responding
          if (heartbeatRef.current) {
            clearTimeout(heartbeatRef.current);
          }
          heartbeatRef.current = setTimeout(() => {
            console.warn("⚠️ Borges ASR hasn't responded in 10 seconds - server may be down");
          }, 10000);

          // Process word transcriptions
          if (data.text && data.text.trim()) {
            console.log(`📝 Processing text: "${data.text}"`);
            processIncrementalTranscription(data.text);
          } else {
            console.warn("⚠️ Received Word message with empty text");
          }
        } else if (data.type === "Step") {
          // VAD step message - can be used for visualization if needed
          console.log("📊 VAD Step:", data.prs);
        } else {
          console.log("📨 Received unknown message type:", data);
        }
      } catch (error) {
        console.error("Error parsing Borges WebSocket message:", error);
      }
    };

    ws.onerror = (error) => {
      console.error("Borges WebSocket error:", error);
    };

    ws.onclose = () => {
      console.log("Borges WebSocket connection closed");
      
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

      // Get microphone access
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setAudioStream(stream);

      // Create AudioContext with 24kHz sample rate (Borges requirement)
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
      setAudioContext(audioCtx);
      
      // Resume AudioContext if suspended (required in modern browsers)
      if (audioCtx.state === 'suspended') {
        console.log("⚠️ AudioContext suspended, resuming...");
        await audioCtx.resume();
        console.log("✅ AudioContext resumed, state:", audioCtx.state);
      }

      const mediaSource = audioCtx.createMediaStreamSource(stream);
      setMediaStreamSource(mediaSource);

      // Use ScriptProcessorNode with 2048 samples (~85ms blocks at 24kHz)
      // Note: Browser requires power of 2 (1920 from Python example is not valid in browser)
      const scriptProcessor = audioCtx.createScriptProcessor(2048, 1, 1);
      
      let audioChunkCount = 0;
      
      scriptProcessor.onaudioprocess = (audioEvent) => {
        audioChunkCount++;
        
        // Log first few chunks to confirm callback is working
        if (audioChunkCount <= 3) {
          console.log(`🔊 onaudioprocess called! Chunk #${audioChunkCount}`);
        }
        
        const audioData = audioEvent.inputBuffer.getChannelData(0);
        
        // Debug: Check audio levels more frequently (10% of chunks)
        if (Math.random() < 0.1) {
          const rms = Math.sqrt(audioData.reduce((sum, val) => sum + val * val, 0) / audioData.length);
          const max = Math.max(...audioData);
          const min = Math.min(...audioData);
          console.log(`🎤 Audio levels - RMS: ${rms.toFixed(4)}, Peak: ${max.toFixed(4)}, Min: ${min.toFixed(4)}`);
          
          if (rms < 0.001) {
            console.warn("⚠️ Very low audio level - mic might be muted or too quiet!");
          }
        }
        
        // Borges expects Float32 PCM data directly
        const pcmData = Array.from(audioData);
        
        // Create msgpack message
        const chunk = {
          type: "Audio",
          pcm: pcmData
        };
        
        if (ws && ws.readyState === WebSocket.OPEN) {
          const encoded = msgpack.encode(chunk);
          ws.send(encoded);
        }
      };

      mediaSource.connect(scriptProcessor);
      scriptProcessor.connect(audioCtx.destination);
      setProcessor(scriptProcessor);

      setIsListening(true);
      console.log("🎙️ Borges ASR listening started");
      console.log("✅ Audio pipeline configured:");
      console.log("  - AudioContext state:", audioCtx.state);
      console.log("  - Sample rate:", audioCtx.sampleRate);
      console.log("  - WebSocket state:", ws.readyState, "(1=OPEN)");
      console.log("  - ScriptProcessor buffer size:", scriptProcessor.bufferSize);
    } catch (error) {
      console.error("Error starting Borges WebSocket ASR:", error);
      throw error;
    }
  }, [isListening, websocket, initializeWebSocket]);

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

      // Close WebSocket connection
      if (websocket && websocket.readyState === WebSocket.OPEN) {
        websocket.close();
        setWebsocket(null);
      }

      setIsListening(false);
      console.log("🛑 Borges ASR listening stopped");
    } catch (error) {
      console.error("Error stopping Borges WebSocket ASR:", error);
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
    browserSupportsSpeechRecognition: () => true,
  };
}

