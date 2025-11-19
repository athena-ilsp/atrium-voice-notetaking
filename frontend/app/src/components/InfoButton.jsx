import { useState } from "react";
import { Info } from "lucide-react";

export default function InfoButton({ title = "Information", message }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* The icon button */}
      <button 
        onClick={() => setOpen(true)} 
        className="info-btn"
        aria-label="More information"
      >
        <Info size={30} />
      </button>

      {/* Modal */}
      {open && (
        <div className="modal-overlay" onClick={() => setOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-black mb-2 font-bold">{title}</h2>
            <p className="text-black">{message}</p>

            <button className="close-btn" onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
