import React from 'react';
import { authenticatedFetchJson } from '../utils/api';
import { useAuth } from '../context/AuthContext';

const ExportCsvButton =  ({sheetId}) => {
    const { logout } = useAuth();

    const handleExport = async () => {
      try {
        const apiBase = import.meta.env.VITE_API_BASE_URL || 'http://localhost:9500';
        const data = await authenticatedFetchJson(`${apiBase}/context-sheets/${sheetId}`, {}, logout);
        
        if (!data) {
          alert("Failed to export context sheet");
          return;
        }
    

        // Convert to CSV string manually
        const csvHeaders = ['dctermcs:identifier', 'dcterms:description', 'cidoc-crm:P67i_is_referred_to_by']; 
        const csvRow = [`"${data.id}"`, `"${data.description}"`, `"${data.interpretation}"`]; 
        const csvContent = [csvHeaders.join(';'), csvRow.join(';')].join('\n');
        //console.log(csvContent);
        
        // Trigger download
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `context_sheet_${data.id}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } catch (err) {
          console.log(err.message);
      } 
        
  }
    return <button  className="text-white" onClick={handleExport}>Export CSV</button>;
 
}

export default ExportCsvButton;
