import { useState } from "react";

export function useConfirm() {
  const [confirmState, setConfirmState] = useState(null);

  const confirm = (message) =>
    new Promise((resolve) => {
      setConfirmState({ message, resolve });
    });

  const handleConfirm = (result) => {
    confirmState.resolve(result);
    setConfirmState(null);
  };

  const ConfirmModal = () =>
    confirmState ? (
      <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50 backdrop-blur-sm">
        <div className="bg-white p-6 rounded-xl w-[90%] max-w-sm shadow-xl">
          <p className="mb-6 text-sm">{confirmState.message}</p>

          <div className="flex justify-end gap-3">
            <button
              onClick={() => handleConfirm(false)}
              className="px-4 py-2 rounded-md bg-gray-100 hover:bg-gray-200"
            >
              Cancel
            </button>

            <button
              onClick={() => handleConfirm(true)}
              className="px-4 py-2 rounded-md bg-red-600 text-white hover:bg-red-700"
            >
              Confirm
            </button>
          </div>
        </div>
      </div>
    ) : null;

  return { confirm, ConfirmModal };
}
