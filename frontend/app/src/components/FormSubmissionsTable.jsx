import { useMemo, useEffect, useState } from 'react';
import DataTable from './DataTable';
import { useNavigate } from 'react-router-dom';
import { Edit, Eye, Mic, Volume2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authenticatedFetchJson } from '../utils/api';



export default function FormSubmissionsTable({ isInfoOpen }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();
  const { logout } = useAuth();

  useEffect(() => {
    const fetchSheets = async () => {
      setLoading(true);
      setError(null);
      try {
        const apiBase = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:9500').trim();
        const sheetsFull = await authenticatedFetchJson(`${apiBase}/context-sheets/`, {}, logout);
        // filter them by curr user
        const userInfo=JSON.parse(localStorage.getItem('user_info'));
        const userID= userInfo.id;
        const sheets = sheetsFull.filter(item => item.created_by === userID);
        setData(sheets);
      } catch (err) {
        // Only show error if it's not an authentication error
        if (err.message !== 'Authentication expired') {
          setError(err.message);
        }
      } finally {
        setLoading(false);
      }
    };
    fetchSheets();
  }, [logout]);

  const handleRowClick = (row) => {
    const path = `/voice-form/${row.id}`;
    console.log('Navigating to:', path);
    navigate(path);
  };

  
const [selectedRows, setSelectedRows] = useState([]);

// Populate all rows as selected on first render
useEffect(() => {
  if (data?.length) {
    const allIds = data.map((row) => row.id);
    setSelectedRows(allIds);
  }
}, [data]);

const handleRowSelect = (id) => {
  setSelectedRows((prevSelected) =>
    prevSelected.includes(id)
      ? prevSelected.filter((rowId) => rowId !== id)
      : [...prevSelected, id]
  );
};

const exportToCSV = () => {
  
      // 1️⃣ Filter selected rows
      const selectedData = data.filter((row) => selectedRows.includes(row.id));
      
      // 2️⃣ Sort selected rows
      const sortedData = [...selectedData].sort((a, b) => 
        new Date(b.created_at) - new Date(a.created_at)  //  descending
        // Use: new Date(b.date) - new Date(a.date)  // ascending
      );
      //console.log(sortedData);
      
      if (selectedRows.length === 0) {
      alert('Please select at least one row to export.');
      return;
    }
    const csvContent = [
      ['dctermcs:identifier', 'dcterms:description', 'cidoc-crm:P67i_is_referred_to_by'],
      ...sortedData.map((row) => [`"${row.title}"`, `"${row.description}"`, `"${row.interpretation}"`]),
    ]
      .map((e) => e.join(';'))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', 'context_sheets.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  
};




  const columns = useMemo(
    () => [
      // {
      //   accessorKey: 'id',
      //   header: 'ID',
      //   size: 60,
      // },
      { id:'title',
        accessorKey: 'title',
        header: 'Ctx Number',
        size: 200,
      },
      {
        id:'description',
        accessorKey: 'description',
        header: 'Description',
        cell: (info) => {
          const message = info.getValue();
          if (!message) return '-';
          return message.length > 80 ? `${message.substring(0, 80)}...` : message;
        },
        size: 300,
        meta: { hideOnMobile: true },
      },
      {
        id:'interpretation',
        accessorKey: 'interpretation',
        header: 'Interpretation',
        cell: (info) => {
          const message = info.getValue();
          if (!message) return '-';
          return message.length > 80 ? `${message.substring(0, 80)}...` : message;
        },
        size: 300,
        meta: { hideOnMobile: true },
      },

      {
        id:'created_at',
        accessorKey: 'created_at',
        header: 'Created On',
        //cell: (info) => new Date(info.getValue()).toLocaleString(),
        cell: (info) => {
          const value = info.getValue();
          if (!value) return '—';

          // Force UTC interpretation
          const utcDate = new Date(value + 'Z');
          return utcDate.toLocaleString();
        },
        size: 180,
      },
      // {
      //   accessorKey: 'recording_filename',
      //   header: 'Recording',
      //   cell: (info) => {
      //     const hasRecording = !!info.getValue();
      //     const canEdit = info.row.original.can_edit;
          
      //     if (!hasRecording) {
      //       return (
      //         <span className="text-gray-400 text-xs px-2.5 py-0.5 flex items-center">
      //           None
      //         </span>
      //       );
      //     }
          
      //     return (
      //       <div className="relative group inline-flex">
      //         <span className={`${canEdit ? 'bg-purple-100 text-purple-800' : 'bg-gray-100 text-gray-600'} text-xs font-medium px-2.5 py-0.5 rounded-full flex items-center`}>
      //           {<Volume2 className="h-3 w-3 mr-1" /> }
      //           {canEdit ? 'Playable' : 'Restricted'}
      //         </span>
      //         <div className="invisible group-hover:visible absolute z-10 w-48 p-2 mt-1 text-xs bg-black text-white rounded shadow-lg">
      //           {canEdit 
      //             ? 'You can play this recording since you created it'
      //             : 'Only the creator can play this recording'}
      //         </div>
      //       </div>
      //     );
      //   },
      //   size: 110,
      // },
      // {
      //   accessorKey: 'can_edit',
      //   header: 'Access',
      //   cell: (info) => (
          
      //       info.getValue() ? (
      //         <span className="bg-green-100 text-green-800 text-xs font-medium px-2.5 py-0.5 rounded-full  items-center inline-flex">
      //           <Edit className="h-3 w-3 mr-1" /> Edit
      //         </span>
      //       ) : (
      //         <span className="bg-gray-100 text-gray-800 text-xs font-medium px-2.5 py-0.5 rounded-full  items-center inline-flex">
      //           <Eye className="h-3 w-3 mr-1" /> View
      //         </span>
      //       )
          
      //   ),
      //   size: 100,
      // },      
      {
        id: 'select',
        header: 'Export',
        cell: ({ row }) => {
          const isChecked = selectedRows.includes(row.original.id);

          return ( 
            <label
              onClick={(e) => e.stopPropagation()}
              style={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                width: "100%",
                height: "100%",
                cursor: "pointer",
                padding: "10px",      // extra clickable area
              }}
            >
              <input
                type="checkbox"
                checked={isChecked}
                onChange={() => handleRowSelect(row.original.id)}
                style={{
                  width: "24px",   // bigger checkbox
                  height: "24px",
                }}
              />
            </label>          
            /*<input
              type="checkbox"
              checked={isChecked}
              onClick={(e) => e.stopPropagation()}
              onChange={() => handleRowSelect(row.original.id)}
            />*/
          );
        },
        size: 50,
      }

    ],
    [selectedRows]
  );

  return (
      <>
      {!isInfoOpen && (
    <div className="w-full">
      <h2 className="text-2xl font-bold mb-4">Context Forms</h2>
      
      {loading && <div>Loading...</div>}
      {error && <div className="text-red-600">{error}</div>}
      {!loading && !error &&
          <>
            <div className='text-end'>
              <div className="fixed right-4 z-50 md:static md:bottom-auto md:left-auto md:right-auto">
                 <button className="z-10 w-full md:w-auto bg-green-600 text-white md:text-sm text-xs md:py-3 py-1 rounded-lg shadow-lg"
                  onClick={() => {
                    if (selectedRows.length === data.length) {
                      setSelectedRows([]); // deselect all
                    } else {
                      setSelectedRows(data.map((row) => row.id)); // select all
                    }
                  }}
                >
                  {selectedRows.length === data.length ? "Deselect All" : "Select All"}
                </button>

                <button className="z-10 ml-0 md:ml-2 mt-2 md:mt-0 w-full md:w-auto bg-blue-600 text-white md:text-sm text-xs md:py-3 py-1 rounded-lg shadow-lg" onClick={exportToCSV}>Export CSV</button>
               
              </div>
            </div>
            <DataTable 
              data={data} 
              columns={columns} 
              onRowClick={handleRowClick}
              initialSorting={[{ id: 'created_at', desc: true }]}
            />
          </>
      }
    </div>
     )}
    </>
  );
} 