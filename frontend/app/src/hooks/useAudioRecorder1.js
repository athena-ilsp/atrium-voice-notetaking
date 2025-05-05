import { useEffect, useRef, useState } from "react";

export function useAudioRecorder(userId, sessionId) {
  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const [audioURL, setAudioURL] = useState(null);
  const pendingChunks = useRef([]);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const dataArrayRef = useRef(null);
  const silenceThreshold = 0.01; // Adjust this value based on testing
  const silenceDurationRef = useRef(0);
  const isAudioActiveRef = useRef(false);
  const chunksRef = useRef([]);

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
    
    const recorder = new MediaRecorder(stream, { mimeType: "audio/webm;codecs=opus" });

    chunksRef.current = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        chunksRef.current.push(event.data);
      }
    };

    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: "audio/webm" });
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
          const blob = new Blob(chunksRef.current, { type: "audio/webm" });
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

  const getAudioBlob = () => {
    if (chunksRef.current.length === 0) return null;
    return new Blob(chunksRef.current, { type: "audio/webm" });
  };

  useEffect(() => {
    const retryBufferedChunks = async () => {
      while (pendingChunks.current.length > 0) {
        const formData = pendingChunks.current.shift();
        try {
          await fetch("http://localhost:5000/upload-chunk", {
            method: "POST",
            body: formData,
          });
        } catch {
          pendingChunks.current.unshift(formData);
          break;
        }
      }
    };

    window.addEventListener("online", retryBufferedChunks);
    return () => window.removeEventListener("online", retryBufferedChunks);
  }, []);

  return {
    audioURL,
    startRecording,
    stopRecording,
    getAudioBlob,
  };
} 