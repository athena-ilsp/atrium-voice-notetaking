import { useState, useRef } from "react";
import {ChevronDown,ChevronUp} from "lucide-react";

export default function Collapse({ title, children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  return (
   
    <div className="mb-4 border rounded-md">
      <button
       type="button"
        onClick={() => setOpen(!open)}
        className={`w-full bg-gray-700 text-left border-1 border-gray-500 text-white px-4 py-2 
          ${open ? 'rounded-t-md rounded-b-none' : 'rounded-md'} 
           hover:border-gray-900 hover:text-gray-200 flex justify-between items-center`}
      >
         {console.log(open)}
        {title}
         <ChevronDown
          className={`w-5 h-5 transition-transform duration-300 ${
            open ? "rotate-180" : "rotate-0"
          }`}
        />
      </button>

      <div
        ref={ref}
        style={{
          maxHeight: open ? "300px" : "0px",
        }}
        className="transition-all duration-300 bg-white-100 overflow- scroll overflow-y-auto"
      >
        <div className="p-4">
          {children}
        </div>
      </div>
    </div>
  );
}