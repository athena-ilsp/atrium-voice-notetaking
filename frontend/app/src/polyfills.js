// Import regenerator-runtime
import 'regenerator-runtime/runtime';

// Buffer polyfill for browser compatibility
import { Buffer } from 'buffer';
if (typeof window !== 'undefined') {
  window.Buffer = Buffer;
  window.global = window.global || window;
}

// SpeechRecognition polyfill
if (typeof window !== 'undefined') {
  window.SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
}

export default {}; 