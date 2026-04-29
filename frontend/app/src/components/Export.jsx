import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { authenticatedFetch } from '../utils/api';
import { Download } from 'lucide-react';

export default function Export({ ids }) {
  const [loading, setLoading] = useState(false);
  const { logout } = useAuth();

  const downloadZip = async () => {
    if (!ids || ids.length === 0) return;

    setLoading(true);

    try {
      const apiBase = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:9500').trim();

      const response = await authenticatedFetch(
        `${apiBase}/export/?sheet_ids=${encodeURIComponent(ids)}`,
        {},
        logout,
      );

      if (!response.ok) {
        throw new Error('Network response was not ok');
      }

      const blob = await response.blob();

      const disposition = response.headers.get('Content-Disposition');
      let filename = 'context_sheets_export.zip';
      if (disposition) {
        const match = disposition.match(/filename="?([^"]+)"?/);
        if (match) filename = match[1];
      }

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();

      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error downloading zip:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={downloadZip}
      disabled={loading || !ids || ids.length === 0}
      className="ml-2 bg-white text-gray-800 font-bold rounded border-b-2 border-b-yellow-500 hover:border-yellow-600 hover:bg-yellow-500 hover:text-white shadow-md py-2 px-6 inline-flex items-center"
    >
      <span className="mr-2">{loading ? 'Downloading...' : 'Export'}</span>
      <Download size="18" />
    </button>
  );
}