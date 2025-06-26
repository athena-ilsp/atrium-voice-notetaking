import { useEffect, useRef, useState, useCallback } from "react";

export function useWebSocketASR({ commands = [], onTranscription, onFlushText }) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [websocket, setWebsocket] = useState(null);
  const [audioContext, setAudioContext] = useState(null);
  const [mediaStreamSource, setMediaStreamSource] = useState(null);
  const [audioStream, setAudioStream] = useState(null);
  const [processor, setProcessor] = useState(null);
  const lastTranscriptRef = useRef(''); // Track last complete transcript
  const heartbeatRef = useRef(null); // Timer to detect ASR silence

  // Store commands in ref to avoid dependency issues
  const commandsRef = useRef(commands);
  useEffect(() => {
    commandsRef.current = commands;
  }, [commands]);

  
    // Process transcription with simple incremental approach
  const processTranscription = useCallback((currentTranscript) => {
    console.log(`🔄 processTranscription called with: "${currentTranscript}"`);
    
    setTranscript(currentTranscript);
    
    if (onTranscription) {
      onTranscription(currentTranscript);
    }

    // Skip if this is the same transcript as the last one (exact duplicate)
    if (currentTranscript === lastTranscriptRef.current) {
      console.log(`⏭️ Skipping exact duplicate transcript: "${currentTranscript}"`);
      return;
    }

    // Only process new text (incremental part)
    let newText = currentTranscript;
    if (lastTranscriptRef.current && currentTranscript.startsWith(lastTranscriptRef.current)) {
      newText = currentTranscript.slice(lastTranscriptRef.current.length).trim();
      if (!newText) {
        lastTranscriptRef.current = currentTranscript;
        return;
      }
    }

    console.log(`🆕 New text to process: "${newText}"`);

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
      .sort((a, b) => b.command.length - a.command.length);

    // Check if the new text contains any commands
    let remainingText = newText;

    for (const { pattern, callback, command } of commandRegexes) {
      if (pattern.test(remainingText)) {
        console.log(`🎯 Command found: "${command}"`);
        callback();
        remainingText = remainingText.replace(pattern, ' ').replace(/\s+/g, ' ').trim();
      }
    }

    // Send any remaining text to wildcard
    if (remainingText && wildcardCommand) {
      console.log(`📝 Sending text to field: "${remainingText}"`);
      wildcardCommand.callback(remainingText);
    }

    lastTranscriptRef.current = currentTranscript;
  }, [onTranscription]);

  // Get WebSocket URL from environment variables
  const getWebSocketUrl = () => {
    const wsUrl = import.meta.env.VITE_ASR_WEBSOCKET_URL || "ws://asimov.athenarc.gr:1980/ws";
    const token = import.meta.env.VITE_ASR_TOKEN || "YOUR_JWT_TOKEN_HERE";
    return `${wsUrl}?token=${token}`;
  };

  // Function to flush remaining text - simplified for new approach
  const flushRemainingText = useCallback(() => {
    // With the new incremental approach, no need to flush - text is processed immediately
    console.log(`🚰 Flush called - no remaining text with incremental processing`);
    
    // Call external flush callback if provided
    if (onFlushText) {
      onFlushText('');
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
        if (data.transcription !== undefined) {
          // Reset heartbeat - server is responding
          if (heartbeatRef.current) {
            clearTimeout(heartbeatRef.current);
          }
          heartbeatRef.current = setTimeout(() => {
            console.warn("⚠️ ASR hasn't responded in 10 seconds - server may be down");
          }, 10000);

          // Handle empty transcriptions (server is responding but no speech detected)
          if (data.transcription.trim()) {
            processTranscription(data.transcription);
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

      // Send stop message to WebSocket
      if (websocket && websocket.readyState === WebSocket.OPEN) {
        const stopMessage = { command: "stop" };
        websocket.send(JSON.stringify(stopMessage));
      }

      // MediaRecorder cleanup handled by processor.stop() above

      // Flush any remaining text before clearing
      flushRemainingText();

      // Clear transcription state for fresh start
      lastTranscriptRef.current = '';

      setIsListening(false);
    } catch (error) {
      console.error("Error stopping WebSocket ASR:", error);
    }
  }, [isListening, audioStream, audioContext, processor, mediaStreamSource, websocket, flushRemainingText]);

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