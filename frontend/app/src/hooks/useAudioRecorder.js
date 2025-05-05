// === useAudioRecorder.js ===

import { useEffect, useRef, useState } from "react";

export function useAudioRecorder(userId, sessionId) {
  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const [audioURL, setAudioURL] = useState(null);
  const pendingChunks = useRef([]);

  const startRecording = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    streamRef.current = stream;
    const recorder = new MediaRecorder(stream, { mimeType: "audio/webm;codecs=opus" });

    const chunks = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        chunks.push(event.data);
        sendAudioChunkToServer(event.data);
      }
    };

    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: "audio/webm" });
      setAudioURL(URL.createObjectURL(blob));
    };

    recorder.start(1000); // emit every second
    mediaRecorderRef.current = recorder;
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      streamRef.current.getTracks().forEach((track) => track.stop());
    }
  };

  const sendAudioChunkToServer = async (chunk) => {
    const formData = new FormData();
    const timestamp = new Date().toISOString().replace(/[-:]/g, "_").replace(/\..+/, "");
    const filename = `recording_${timestamp}.webm`;

    formData.append("chunk", chunk, filename);
    formData.append("session_id", sessionId);
    formData.append("user_id", userId);

    try {
      await fetch("http://localhost:5000/upload-chunk", {
        method: "POST",
        body: formData,
      });
    } catch (err) {
      console.warn("Buffering chunk due to error", err);
      pendingChunks.current.push(formData);
    }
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
  };
}
