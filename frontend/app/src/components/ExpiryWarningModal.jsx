import { AlertTriangle, Clock, Loader2 } from 'lucide-react';
import { useState } from 'react';

export default function ExpiryWarningModal({ isOpen, onExtend, onDismiss }) {
  const [isExtending, setIsExtending] = useState(false);
  
  if (!isOpen) return null;

  const handleExtend = async () => {
    setIsExtending(true);
    try {
      await onExtend();
    } finally {
      setIsExtending(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4 shadow-xl">
        <div className="flex items-center mb-4">
          <AlertTriangle className="h-6 w-6 text-orange-500 mr-2" />
          <h2 className="text-lg font-semibold text-gray-900">Session Expiring Soon</h2>
        </div>
        
        <div className="mb-6">
          <div className="flex items-center mb-2">
            <Clock className="h-4 w-4 text-gray-500 mr-2" />
            <p className="text-gray-700">Your session will expire in 5 minutes.</p>
          </div>
          <p className="text-sm text-gray-600">
            To continue working, please extend your session or you will be automatically logged out.
          </p>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={handleExtend}
            disabled={isExtending}
            className={`flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition-colors flex items-center justify-center ${isExtending ? 'opacity-75 cursor-not-allowed' : ''}`}
          >
            {isExtending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Refreshing...
              </>
            ) : (
              'Extend Session'
            )}
          </button>
          <button
            onClick={onDismiss}
            disabled={isExtending}
            className={`flex-1 bg-gray-300 hover:bg-gray-400 text-gray-700 font-medium py-2 px-4 rounded-lg transition-colors ${isExtending ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            Dismiss
          </button>
        </div>
        
        <div className="mt-3 text-xs text-gray-500 text-center">
          Session will be extended for 2 hours
        </div>
      </div>
    </div>
  );
} 