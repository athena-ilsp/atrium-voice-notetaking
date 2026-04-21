import { useState, useRef } from "react";

export default function Collapse({ title, children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  return (
    <div className="mb-4 border rounded">
      <button
       type="button"
        onClick={() => setOpen(!open)}
        className="w-full text-left bg-teal-600 text-white px-4 py-2"
      >
        {title}
      </button>

      <div
        ref={ref}
        style={{
          maxHeight: open ? ref.current?.scrollHeight + "px" : "0px",
        }}
        className="overflow-hidden transition-all duration-300 bg-white-100"
      >
        <div className="p-4">
          {children}
        </div>
      </div>
    </div>
  );
}