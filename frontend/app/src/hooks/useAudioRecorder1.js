import { useEffect, useRef, useState } from "react";
import { checkAudioSupport } from '../utils/audioSupport';

// Function to get the best supported MIME type for the browser
const getSupportedMimeType = () => {
  const support = checkAudioSupport();
  
  if (support.supportedMimeTypes.length === 0) {
    console.warn('No MIME types supported by MediaRecorder');
    return '';
  }

  // Return the first (most preferred) supported type
  const selectedType = support.supportedMimeTypes[0];
  console.log(`Selected MIME type: ${selectedType} from ${support.supportedMimeTypes.length} supported types`);
  return selectedType;
};

export function useAudioRecorder(userId, sessionId) {
  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const [audioURL, setAudioURL] = useState(null);
  const [supportedMimeType, setSupportedMimeType] = useState('');
  // const pendingChunks = useRef([]); // No longer used - was for chunk uploading
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const dataArrayRef = useRef(null);
  const silenceThreshold = 0.01; // Adjust this value based on testing
  const silenceDurationRef = useRef(0);
  const isAudioActiveRef = useRef(false);
  const chunksRef = useRef([]);

  // Initialize supported MIME type on component mount
  useEffect(() => {
    const mimeType = getSupportedMimeType();
    setSupportedMimeType(mimeType);
  }, []);

  const startRecording = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    streamRef.current = stream;
    
    // Set up audio analysis
    audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
    analyserRef.current = audioContextRef.current.createAnalyser();
    analyserRef.current.fftSize = 2048;
    const bufferLength = analyserRef.current.frequencyBinCount;
    dataArrayRef.current = new Uint8Array(bufferLength);
    
    // Connect the stream to the analyser
    const source = audioContextRef.current.createMediaStreamSource(stream);
    source.connect(analyserRef.current);
    
    // Start monitoring audio levels
    startAudioLevelMonitoring();
    
    // Use the detected supported MIME type
    const recorderOptions = supportedMimeType ? { mimeType: supportedMimeType } : {};
    const recorder = new MediaRecorder(stream, recorderOptions);

    chunksRef.current = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        chunksRef.current.push(event.data);
      }
    };

    recorder.onstop = () => {
      // Use the MIME type that was actually used by the recorder
      const actualMimeType = recorder.mimeType || supportedMimeType || 'audio/webm';
      const blob = new Blob(chunksRef.current, { type: actualMimeType });
      setAudioURL(URL.createObjectURL(blob));
    };

    recorder.start(1000); // Collect data every second
    mediaRecorderRef.current = recorder;
  };

  const startAudioLevelMonitoring = () => {
    const checkAudioLevel = () => {
      if (!analyserRef.current || !dataArrayRef.current) return;
      
      analyserRef.current.getByteFrequencyData(dataArrayRef.current);
      
      // Calculate average volume level
      const average = dataArrayRef.current.reduce((acc, val) => acc + val, 0) / dataArrayRef.current.length;
      const normalizedLevel = average / 255; // Normalize to 0-1 range
      
      // Check if audio is active based on threshold
      if (normalizedLevel > silenceThreshold) {
        isAudioActiveRef.current = true;
        silenceDurationRef.current = 0;
      } else {
        silenceDurationRef.current += 100; // Assuming this runs every 100ms
        // If silence for more than 1 second, mark as inactive
        if (silenceDurationRef.current > 1000) {
          isAudioActiveRef.current = false;
        }
      }
      
      // Continue monitoring
      requestAnimationFrame(checkAudioLevel);
    };
    
    checkAudioLevel();
  };

  const stopRecording = () => {
    return new Promise((resolve) => {
      if (mediaRecorderRef.current) {
        mediaRecorderRef.current.onstop = () => {
          // Use the MIME type that was actually used by the recorder
          const actualMimeType = mediaRecorderRef.current.mimeType || supportedMimeType || 'audio/webm';
          const blob = new Blob(chunksRef.current, { type: actualMimeType });
          setAudioURL(URL.createObjectURL(blob));
          resolve(blob);
        };
        mediaRecorderRef.current.stop();
        streamRef.current.getTracks().forEach((track) => track.stop());
        // Clean up audio context
        if (audioContextRef.current) {
          audioContextRef.current.close();
          audioContextRef.current = null;
        }
      } else {
        resolve(null);
      }
    });
  };

  // TODO: unused. We used to send chunks and combine them in the server
  const getAudioBlob = () => {
    if (chunksRef.current.length === 0) return null;
    // Use the MIME type that was detected for this browser
    const actualMimeType = mediaRecorderRef.current?.mimeType || supportedMimeType || 'audio/webm';
    return new Blob(chunksRef.current, { type: actualMimeType });
  };

  // Commented out - no longer uploading chunks in real-time
  // useEffect(() => {
  //   const retryBufferedChunks = async () => {
  //     while (pendingChunks.current.length > 0) {
  //       const formData = pendingChunks.current.shift();
  //       try {
  //         await fetch("http://localhost:5000/upload-chunk", {
  //           method: "POST",
  //           body: formData,
  //         });
  //       } catch {
  //         pendingChunks.current.unshift(formData);
  //         break;
  //       }
  //     }
  //   };

  //   window.addEventListener("online", retryBufferedChunks);
  //   return () => window.removeEventListener("online", retryBufferedChunks);
  // }, []);

  return {
    audioURL,
    startRecording,
    stopRecording,
    getAudioBlob,
  };
} 