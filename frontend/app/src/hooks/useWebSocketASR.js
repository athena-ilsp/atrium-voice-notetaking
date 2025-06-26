import { useEffect, useRef, useState, useCallback } from "react";

export function useWebSocketASR({ commands = [], onTranscription, onFlushText }) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [websocket, setWebsocket] = useState(null);
  const [audioContext, setAudioContext] = useState(null);
  const [mediaStreamSource, setMediaStreamSource] = useState(null);
  const [audioStream, setAudioStream] = useState(null);
  const [processor, setProcessor] = useState(null);
  const bufferArrayRef = useRef([]);
  const transcriptionBufferRef = useRef([]); // Buffer for recent transcriptions
  const lastTranscriptionRef = useRef(''); // Track last transcription to avoid duplicates
  const flushTimerRef = useRef(null); // Timer for auto-flushing text
  const CHUNK_SIZE = 16000; // 16 kHz * 1 second
  const TRANSCRIPTION_BUFFER_SIZE = 2; // Reduced buffer size for faster response
  const AUTO_FLUSH_DELAY = 2000; // Auto-flush text after 2 seconds of no new speech

  // Store commands in ref to avoid dependency issues
  const commandsRef = useRef(commands);
  useEffect(() => {
    commandsRef.current = commands;
  }, [commands]);

  // Convert Float32Array to Int16Array for 16-bit PCM encoding
  const convertFloat32ToInt16 = useCallback((buffer) => {
    const len = buffer.length;
    const result = new Int16Array(len);
    for (let i = 0; i < len; i++) {
      // Convert float [-1.0, 1.0] to int16 [-32768, 32767]
      result[i] = Math.min(1, Math.max(-1, buffer[i])) * 0x7FFF;
    }
    return result;
  }, []);

  // Convert Int16Array to raw binary data for WebSocket transmission
  const convertToBinary = useCallback((data) => {
    const buffer = new ArrayBuffer(data.length * 2); // 2 bytes per sample (16 bits)
    const view = new DataView(buffer);
    for (let i = 0; i < data.length; i++) {
      view.setInt16(i * 2, data[i], true); // true for little-endian byte order
    }
    return new Uint8Array(buffer);
  }, []);

  // Process received transcription and handle commands with buffer approach
  const processTranscription = useCallback((transcriptionText) => {
    console.log(`🔄 processTranscription called with: "${transcriptionText}"`);
    console.log(`📋 Last transcription was: "${lastTranscriptionRef.current}"`);
    
    setTranscript(transcriptionText);
    
    if (onTranscription) {
      onTranscription(transcriptionText);
    }

    // Skip if this is the same transcription as the last one (exact duplicate)
    if (transcriptionText === lastTranscriptionRef.current) {
      console.log(`⏭️ Skipping exact duplicate transcription: "${transcriptionText}"`);
      return;
    }

    // Check if this is an incremental update (current text contains the previous text)
    let newText = transcriptionText;
    if (lastTranscriptionRef.current && transcriptionText.startsWith(lastTranscriptionRef.current)) {
      // Extract only the new part
      newText = transcriptionText.slice(lastTranscriptionRef.current.length).trim();
      console.log(`📝 Incremental update detected. New part: "${newText}"`);
      
      // If there's no new text, skip processing
      if (!newText) {
        console.log(`⏭️ No new text to process`);
        lastTranscriptionRef.current = transcriptionText;
        return;
      }
    } else {
      console.log(`🆕 Fresh transcription (not incremental): "${newText}"`);
    }

    // Update last transcription
    lastTranscriptionRef.current = transcriptionText;
    console.log(`✅ Processing new text: "${newText}"`);

    // Add only the new text to transcription buffer
    transcriptionBufferRef.current.push(newText);

    const currentCommands = commandsRef.current;
    const wildcardCommand = currentCommands.find(cmd => cmd.command === "*");
    
    // Build regex patterns for all commands (except wildcard)
    const commandRegexes = currentCommands
      .filter(cmd => cmd.command !== "*")
      .map(cmd => ({
        pattern: new RegExp(`\\b${cmd.command.replace(/\s+/g, '\\s+')}\\b`, 'i'),
        callback: cmd.callback,
        command: cmd.command
      }))
      // Sort by command length (longest first) to avoid conflicts
      .sort((a, b) => b.command.length - a.command.length);

    // Combine all buffer text
    const combinedText = transcriptionBufferRef.current.join(' ');
    let remainingText = combinedText;
    let commandExecuted = false;

    // Find and execute commands, removing them from text
    for (const {pattern, callback, command} of commandRegexes) {
      if (pattern.test(remainingText)) {
        console.log(`Executing command: "${command}" found in: "${combinedText}"`);
        callback();
        remainingText = remainingText.replace(pattern, ' ').replace(/\s+/g, ' ').trim();
        commandExecuted = true;
      }
    }

    if (commandExecuted) {
      // Clear any pending auto-flush timer since we're processing a command
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      
      // Send any remaining text to wildcard
      if (remainingText && wildcardCommand) {
        console.log(`Sending remaining text to wildcard: "${remainingText}"`);
        wildcardCommand.callback(remainingText);
      }
      
      // Clear the buffer after processing command
      transcriptionBufferRef.current = [];
    } else if (transcriptionBufferRef.current.length >= TRANSCRIPTION_BUFFER_SIZE) {
      // Clear any pending auto-flush timer since we're flushing now
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      
      // Buffer full, no commands found - flush all text to wildcard and clear buffer
      if (combinedText.trim() && wildcardCommand) {
        console.log(`Buffer full, flushing all text to wildcard: "${combinedText}"`);
        wildcardCommand.callback(combinedText);
      }
      transcriptionBufferRef.current = [];
    } else {
      // Keep accumulating for potential future commands
      // Don't send current transcription to wildcard yet - wait for more context
      console.log(`Accumulating in buffer: [${transcriptionBufferRef.current.join(', ')}]`);
      
      // Set up auto-flush timer
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current);
      }
      
      flushTimerRef.current = setTimeout(() => {
        const currentCommands = commandsRef.current;
        const wildcardCommand = currentCommands.find(cmd => cmd.command === "*");
        const combinedText = transcriptionBufferRef.current.join(' ');
        
        if (combinedText.trim() && wildcardCommand) {
          console.log(`⏰ Auto-flushing accumulated text to wildcard: "${combinedText}"`);
          wildcardCommand.callback(combinedText);
          transcriptionBufferRef.current = [];
        }
      }, AUTO_FLUSH_DELAY);
    }

  }, [onTranscription]);

  // Get WebSocket URL from environment variables
  const getWebSocketUrl = () => {
    const wsUrl = import.meta.env.VITE_ASR_WEBSOCKET_URL || "ws://asimov.athenarc.gr:1980/ws";
    const token = import.meta.env.VITE_ASR_TOKEN || "YOUR_JWT_TOKEN_HERE";
    return `${wsUrl}?token=${token}`;
  };

  // Function to flush remaining buffer text to wildcard
  const flushRemainingText = useCallback(() => {
    const currentCommands = commandsRef.current;
    const wildcardCommand = currentCommands.find(cmd => cmd.command === "*");
    const combinedText = transcriptionBufferRef.current.join(' ');
    
    if (combinedText.trim() && wildcardCommand) {
      console.log(`🚰 Flushing remaining text to wildcard: "${combinedText}"`);
      wildcardCommand.callback(combinedText);
    }
    
    // Clear the buffer
    transcriptionBufferRef.current = [];
    
    // Call external flush callback if provided
    if (onFlushText && combinedText.trim()) {
      onFlushText(combinedText);
    }
  }, [onFlushText]);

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
        if (data.transcription) {
          processTranscription(data.transcription);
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
      setWebsocket(null);
    };

    return ws;
  }, [processTranscription]);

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

      // Send initial start message
      const startMessage = {
        command: "start",
        type: "stream",
        language: "en"
      };
      ws.send(JSON.stringify(startMessage));

      // Get microphone access
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setAudioStream(stream);

      // Create AudioContext with 16kHz sample rate
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
      setAudioContext(audioCtx);

      const mediaSource = audioCtx.createMediaStreamSource(stream);
      setMediaStreamSource(mediaSource);

      const scriptProcessor = audioCtx.createScriptProcessor(4096, 1, 1);
      scriptProcessor.onaudioprocess = (audioEvent) => {
        const audioData = audioEvent.inputBuffer.getChannelData(0);
        const int16Array = convertFloat32ToInt16(audioData);
        
        // Store audio data in buffer
        bufferArrayRef.current.push(...int16Array);

        // Send 1-second chunks
        if (bufferArrayRef.current.length >= CHUNK_SIZE) {
          const chunk = bufferArrayRef.current.slice(0, CHUNK_SIZE);
          bufferArrayRef.current = bufferArrayRef.current.slice(CHUNK_SIZE);

          const binaryData = convertToBinary(chunk);
          const audioBase64 = btoa(String.fromCharCode.apply(null, binaryData));
          const message = { audio_data: audioBase64 };

          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(message));
          }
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
  }, [isListening, websocket, initializeWebSocket, convertFloat32ToInt16, convertToBinary]);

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

      // Clean up audio processing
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

      // Clear buffer
      bufferArrayRef.current = [];
      
      // Clear any pending flush timer
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      
      // Flush any remaining text before clearing
      flushRemainingText();
      
      // Clear transcription state for fresh start
      lastTranscriptionRef.current = '';
      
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
    flushRemainingText,
    browserSupportsSpeechRecognition: () => true, // WebSocket ASR doesn't depend on browser support
  };
} 