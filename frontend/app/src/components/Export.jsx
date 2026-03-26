
import {React,useState} from "react";
import { useAuth } from "../context/AuthContext";
import { authenticatedFetchJson } from '../utils/api';

export default function Export({ids}) {
     const [loading, setLoading] = useState(false);
     const { logout } = useAuth();

      const downloadZip = async () => {
        //console.log(ids);
        if (!ids || ids.length === 0) return;

        setLoading(true);
        
  
    
      try {
        const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:9500';
        
        const response = await authenticatedFetchJson(`${apiBase}/export/${ids}`, {}, logout);    
        console.log(response);
        if (!response.ok) {
          throw new Error('Network response was not ok');
        }
    
        // Convert the response to a blob
        const blob = await response.blob();
    
        // Generate a URL for the blob
        const url = window.URL.createObjectURL(blob);
    
        // Create a temporary <a> element to trigger download
        const a = document.createElement('a');
        a.href = url;
        a.download = 'context_sheets.zip'; // default filename
        document.body.appendChild(a);
        a.click();
    
        // Clean up
        a.remove();
        window.URL.revokeObjectURL(url);  
    
      } catch (error) {
        console.error('Error downloading zip:', error);
      }
    
    }

     return (
        <button onClick={downloadZip} disabled={loading || !ids || ids.length === 0}
            className="z-10 ml-0 md:ml-2 mt-2 md:mt-0 w-full md:w-auto bg-blue-600 text-white md:text-sm text-xs md:py-3 py-1 rounded-lg shadow-lg">Export 
            {loading ? 'Downloading...' : ''}
        </button>
  ); 

}