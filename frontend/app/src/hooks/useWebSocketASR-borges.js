import { useEffect, useRef, useState, useCallback } from "react";
import msgpack from "msgpack-lite";

// Pre-compile regex patterns for number conversion (performance optimization)
// These are compiled once and reused, rather than creating new regex objects on each call
const NUMBER_CONVERSION_PATTERNS = (() => {
  // Compound numbers (twenty-five, thirty-six, etc.) - single regex with alternation
  const compoundPatterns = [
    'twenty\\s*-?\\s*(?:five|six|seven|eight|nine)',
    'thirty\\s*-?\\s*(?:one|two|three|four|five|six|seven|eight|nine)',
    'forty\\s*-?\\s*(?:one|two|three|four|five|six|seven|eight|nine)',
    'fifty\\s*-?\\s*(?:one|two|three|four|five|six|seven|eight|nine)',
    'sixty\\s*-?\\s*(?:one|two|three|four|five|six|seven|eight|nine)',
    'seventy\\s*-?\\s*(?:one|two|three|four|five|six|seven|eight|nine)',
    'eighty\\s*-?\\s*(?:one|two|three|four|five|six|seven|eight|nine)',
    'ninety\\s*-?\\s*(?:one|two|three|four|five|six|seven|eight|nine)'
  ].join('|');
  
  const compoundRegex = new RegExp(`\\b(${compoundPatterns})\\b`, 'gi');
  
  // Mapping for compound number replacements (all variations: spaced, hyphenated, no space)
  const compoundMap = new Map();
  const tens = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const ones = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
  
  // Generate all compound numbers (21-29, 31-39, ..., 91-99)
  tens.forEach((ten, tenIdx) => {
    ones.forEach((one, oneIdx) => {
      const num = String((tenIdx + 2) * 10 + (oneIdx + 1));
      const variations = [
        `${ten} ${one}`, `${ten}-${one}`, `${ten}${one}`
      ];
      variations.forEach(variation => compoundMap.set(variation, num));
    });
  });
  
  // Tens regex (simpler pattern)
  const tensRegex = new RegExp('\\b(ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?![\\s-]*(?:one|two|three|four|five|six|seven|eight|nine))([\\.,\\s]|$)', 'gi');
  const tensMap = new Map([
    ['ten', '10'], ['twenty', '20'], ['thirty', '30'], ['forty', '40'], ['fifty', '50'],
    ['sixty', '60'], ['seventy', '70'], ['eighty', '80'], ['ninety', '90']
  ]);
  
  // Basic numbers 0-9
  const basicRegex = new RegExp('\\b(zero|one|two|three|four|five|six|seven|eight|nine)\\b', 'gi');
  const basicMap = new Map([
    ['zero', '0'], ['one', '1'], ['two', '2'], ['three', '3'], ['four', '4'],
    ['five', '5'], ['six', '6'], ['seven', '7'], ['eight', '8'], ['nine', '9']
  ]);
  
  return { compoundRegex, compoundMap, tensRegex, tensMap, basicRegex, basicMap };
})();

export function useWebSocketASRBorges({ 
  currentField = 'title',
  currentFieldValue = '',
  currentCursorPosition = 0,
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
  const warningTimeoutRef = useRef(null);
  const [warning,setWarning]=useState(null);
  const [warningBg,setWarningBg]=useState(null);

  // 🔧 Use refs to avoid stale closure issues
  const currentFieldRef = useRef(currentField);
  const currentFieldValueRef = useRef(currentFieldValue);
  const currentCursorPositionRef = useRef(currentCursorPosition);
  const onFieldUpdateRef = useRef(onFieldUpdate);
  const onCommandsRef = useRef(onCommands);

  // Keep refs updated
  useEffect(() => {
    currentFieldRef.current = currentField;
    currentFieldValueRef.current = currentFieldValue;
    currentCursorPositionRef.current = currentCursorPosition;
    onFieldUpdateRef.current = onFieldUpdate;
    onCommandsRef.current = onCommands;
  }, [currentField, currentFieldValue, currentCursorPosition, onFieldUpdate, onCommands]);

  // Process incremental transcription chunks
  const processIncrementalTranscription = useCallback((newChunk) => {
    console.log(`🎤 Borges New chunk: "${newChunk}"`);
    
    // Clear warning when we receive valid transcription
    if (warningTimeoutRef.current) {
      clearTimeout(warningTimeoutRef.current);
      warningTimeoutRef.current = null;
    }
    setWarning(null);
    setWarningBg(null);
    
    if (!newChunk.trim()) {
      console.log("📭 Empty chunk, skipping");
      return;
    }

    // 🔧 Get CURRENT values from refs (not stale closure)
    const currentFieldName = currentFieldRef.current;
    const currentValue = currentFieldValueRef.current;
    const cursorPos = currentCursorPositionRef.current;

    console.log(`📍 Processing for field: ${currentFieldName}, current value: "${currentValue}", cursor position: ${cursorPos}`);

    // 1. Insert new chunk at cursor position instead of appending to end
    const beforeCursor = currentValue.substring(0, cursorPos);
    const afterCursor = currentValue.substring(cursorPos);
    // Add space before new chunk if there's text before cursor and it doesn't already end with space
    const spaceBefore = (beforeCursor && !beforeCursor.endsWith(' ') && !beforeCursor.endsWith('\n')) ? ' ' : '';
    const insertedText = spaceBefore + newChunk;
    const combinedText = beforeCursor + insertedText + afterCursor;
    // Calculate new cursor position after insertion (before cleaning)
    const newCursorPosBeforeCleaning = cursorPos + insertedText.length;
    
    // 2. Command detection regex (case-insensitive, with optional punctuation)
    const commandRegex = /\b(next input|previous input|clear input|clearinput|submit form|submit input)[.,!?]*\b/gi;
    
    // 3. Extract commands and clean text
    const commands = [];
    let cleanedText = combinedText.replace(commandRegex, (match) => {
      const cleanCommand = match.toLowerCase().replace(/[.,!?]+$/, '');
      commands.push(cleanCommand);
      console.log(`🎯 Detected command: "${cleanCommand}"`);
      return ''; // Replace with empty string instead of space
    });
    
    // 4. Convert number words to digits (using pre-compiled regexes for performance)
    // First handle compound numbers (e.g., "twenty-five" → "25", "thirty-six" → "36")
    cleanedText = cleanedText.replace(NUMBER_CONVERSION_PATTERNS.compoundRegex, (match) => {
      // Normalize the match (remove extra spaces, handle hyphens)
      const normalized = match.toLowerCase().replace(/\s+/g, ' ').replace(/\s*-?\s*/g, '-');
      const normalizedSpaced = match.toLowerCase().replace(/\s*-?\s*/g, ' ');
      const normalizedNoSpace = match.toLowerCase().replace(/\s*-?\s*/g, '');
      
      // Try to find in map (check all variations)
      return NUMBER_CONVERSION_PATTERNS.compoundMap.get(normalized) ||
             NUMBER_CONVERSION_PATTERNS.compoundMap.get(normalizedSpaced) ||
             NUMBER_CONVERSION_PATTERNS.compoundMap.get(normalizedNoSpace) ||
             match; // Fallback if not found
    });
    
    // Handle tens (twenty, thirty, etc.) - must come after compound numbers
    cleanedText = cleanedText.replace(NUMBER_CONVERSION_PATTERNS.tensRegex, (match, word, suffix) => {
      const normalizedWord = word.toLowerCase();
      const digit = NUMBER_CONVERSION_PATTERNS.tensMap.get(normalizedWord);
      return digit ? digit + (suffix || '') : match;
    });
    
    // Handle basic numbers 0-9
    cleanedText = cleanedText.replace(NUMBER_CONVERSION_PATTERNS.basicRegex, (match) => {
      const normalized = match.toLowerCase();
      return NUMBER_CONVERSION_PATTERNS.basicMap.get(normalized) || match;
    });
    
    // 5. Clean up extra spaces and punctuation more thoroughly
    cleanedText = cleanedText
      .replace(/\bunderscore\b/gi, '_')     // Handle special words
      .replace(/\bhashtag\b/gi, '#')
      .replace(/\s+/g, ' ')                // Multiple spaces -> single space
      .replace(/^\s+|\s+$/g, '')           // Trim start and end
      .replace(/\s+([.,!?])/g, '$1')       // Remove spaces before punctuation
      .replace(/([.,!?])\s*([.,!?])+/g, '$1'); // Remove duplicate punctuation
    
    console.log(`📝 Cleaned text: "${cleanedText}"`);
    
    // 6. 🔧 EXECUTE COMMANDS FIRST (so focus changes before field update)
    if (commands.length > 0 && onCommandsRef.current) {
      console.log(`🚀 Executing commands FIRST: ${commands.join(', ')}`);
      onCommandsRef.current(commands);
    }

    // 7. 🔧 Check if clear command was executed - if so, DON'T update field
    const hasClearCommand = commands.some(cmd => cmd === 'clear input' || cmd === 'clearinput');
    
    if (hasClearCommand) {
      console.log(`🧹 Clear command executed - skipping field update to keep field empty`);
    } else {
      // 8. Calculate new cursor position after cleaning
      // The cleaning might have changed the text length, so we need to adjust
      // We'll approximate by keeping the relative position, but a more accurate approach
      // would be to track the inserted text through the cleaning process
      const lengthDiff = cleanedText.length - combinedText.length;
      const newCursorPos = Math.max(0, Math.min(cleanedText.length, newCursorPosBeforeCleaning + lengthDiff));
      
      // Update field with cleaned text (will use CURRENT field after focus change)
      // Wait a tiny bit for focus change to take effect
      setTimeout(() => {
        const finalFieldName = currentFieldRef.current; // Get field AFTER commands executed
        console.log(`📝 Updating field: ${finalFieldName} = "${cleanedText}" at cursor position ${newCursorPos}`);
        
        if (onFieldUpdateRef.current) {
          // Pass the cleaned text and new cursor position
          onFieldUpdateRef.current(finalFieldName, cleanedText, newCursorPos);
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
            // Delay warning appearance by 2 seconds
            if (!warningTimeoutRef.current) {
              warningTimeoutRef.current = setTimeout(() => {
                setWarning('⚠️ Very low audio level - mic might be muted or too quiet!');
                setWarningBg('100');
                console.warn("⚠️ Very low audio level - mic might be muted or too quiet!");
              }, 3000);
            }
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
      // Clear warning timeout if exists
      if (warningTimeoutRef.current) {
        clearTimeout(warningTimeoutRef.current);
        warningTimeoutRef.current = null;
      }
      setWarning(null);
      setWarningBg(null);
      
      // Stop audio stream
      if (audioStream) {
        audioStream.getTracks().forEach((track) => track.stop());
        setAudioStream(null);
      }

      // Close audio context (only if not already closed)
      if (audioContext && audioContext.state !== 'closed') {
        audioContext.close().catch(err => {
          console.warn("Error closing AudioContext:", err);
        });
        setAudioContext(null);
      } else if (audioContext) {
        // Already closed, just clear the ref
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

  // Cleanup on unmount - use refs to avoid stale closures
  const audioContextRef = useRef(null);
  const audioStreamRef = useRef(null);
  const processorRef = useRef(null);
  const mediaStreamSourceRef = useRef(null);
  const websocketRef = useRef(null);
  
  // Keep refs in sync with state
  useEffect(() => {
    audioContextRef.current = audioContext;
    audioStreamRef.current = audioStream;
    processorRef.current = processor;
    mediaStreamSourceRef.current = mediaStreamSource;
    websocketRef.current = websocket;
  }, [audioContext, audioStream, processor, mediaStreamSource, websocket]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      // Clean up audio stream
      if (audioStreamRef.current) {
        audioStreamRef.current.getTracks().forEach((track) => track.stop());
      }

      // Close audio context (only if not already closed)
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(err => {
          console.warn("Error closing AudioContext in cleanup:", err);
        });
      }

      // Clean up ScriptProcessor
      if (processorRef.current) {
        try {
          processorRef.current.disconnect();
        } catch (err) {
          console.warn("Error disconnecting processor:", err);
        }
      }

      if (mediaStreamSourceRef.current) {
        try {
          mediaStreamSourceRef.current.disconnect();
        } catch (err) {
          console.warn("Error disconnecting mediaStreamSource:", err);
        }
      }

      // Close WebSocket connection
      if (websocketRef.current && websocketRef.current.readyState !== WebSocket.CLOSED) {
        websocketRef.current.close();
      }
    };
  }, []); // Empty deps - only run on unmount

  return {
    warningBg,
    warning,
    transcript,
    listening: isListening,
    resetTranscript,
    startListening,
    stopListening,
    browserSupportsSpeechRecognition: () => true,
  };
}

