import { useState } from "react";

export default function Tooltip({ children, text, position = "top" }) {
  const [visible, setVisible] = useState(false);

  const baseStyles =
    "absolute z-10 px-3 py-2 text-sm font-medium text-white bg-black rounded shadow transition-opacity duration-200";

  const positions = {
    top: "bottom-full left-1/2 -translate-x-1/2 mb-2",
    bottom: "top-full left-1/2 -translate-x-1/2 mt-2",
    left: "right-full top-1/2 -translate-y-1/2 mr-2",
    right: "left-full top-1/2 -translate-y-1/2 ml-2",
  };

  return (
    <div
      className="relative inline-flex"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
    >
      {children}

      <div
        className={`${baseStyles} ${positions[position]} ${
          visible ? "opacity-100 visible" : "opacity-0 invisible"
        }`}
      >
        {text}
      </div>
    </div>
  );
}