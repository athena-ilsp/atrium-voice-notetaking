// Utility functions for checking browser audio recording support

export const checkAudioSupport = () => {
  const results = {
    mediaRecorderSupported: typeof MediaRecorder !== 'undefined',
    getUserMediaSupported: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
    supportedMimeTypes: [],
    unsupportedMimeTypes: [],
  };

  // Test common MIME types
  const mimeTypesToTest = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4;codecs=mp4a.40.2',
    'audio/mp4',
    'audio/mpeg',
    'audio/wav',
    'audio/ogg;codecs=opus',
    'audio/ogg',
    'audio/3gpp',
    'audio/aac',
  ];

  if (results.mediaRecorderSupported) {
    mimeTypesToTest.forEach(mimeType => {
      if (MediaRecorder.isTypeSupported(mimeType)) {
        results.supportedMimeTypes.push(mimeType);
      } else {
        results.unsupportedMimeTypes.push(mimeType);
      }
    });
  }

  return results;
};

export const getBrowserInfo = () => {
  const userAgent = navigator.userAgent;
  let browser = 'Unknown';
  
  if (userAgent.includes('Chrome')) {
    browser = 'Chrome';
  } else if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) {
    browser = 'Safari';
  } else if (userAgent.includes('Firefox')) {
    browser = 'Firefox';
  } else if (userAgent.includes('Edge')) {
    browser = 'Edge';
  }

  // Use modern API if available, fallback to parsing userAgent
  const platform = navigator.userAgentData?.platform || 
    (userAgent.includes('Mac') ? 'macOS' : 
     userAgent.includes('Windows') ? 'Windows' : 
     userAgent.includes('Linux') ? 'Linux' : 'Unknown');

  return {
    browser,
    userAgent,
    platform,
  };
};

export const logAudioSupportInfo = () => {
  const support = checkAudioSupport();
  const browser = getBrowserInfo();
  
  console.group('🎤 Audio Recording Support Info');
  console.log('Browser:', browser.browser);
  console.log('Platform:', browser.platform);
  console.log('MediaRecorder supported:', support.mediaRecorderSupported);
  console.log('getUserMedia supported:', support.getUserMediaSupported);
  
  if (support.supportedMimeTypes.length > 0) {
    console.log('✅ Supported MIME types:', support.supportedMimeTypes);
  }
  
  if (support.unsupportedMimeTypes.length > 0) {
    console.log('❌ Unsupported MIME types:', support.unsupportedMimeTypes);
  }
  
  console.groupEnd();
  
  return support;
}; 