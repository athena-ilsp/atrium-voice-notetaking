// Import regenerator-runtime
import 'regenerator-runtime/runtime';

// SpeechRecognition polyfill
if (typeof window !== 'undefined') {
  window.SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
}

export default {}; 