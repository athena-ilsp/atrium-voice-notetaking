
import {React,useState} from "react";
import { useAuth } from "../context/AuthContext";
import { authenticatedFetchJson } from '../utils/api';
import {Download} from 'lucide-react';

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
            className="ml-2 bg-white text-gray-800 font-bold rounded border-b-2 border-b-yellow-500 hover:border-yellow-600 hover:bg-yellow-500 hover:text-white shadow-md py-2 px-6 inline-flex items-center">Export 
             <span class="mr-2">{loading ? 'Downloading...' : ''}</span>
            <Download size="18"/>
        </button>
  ); 

}