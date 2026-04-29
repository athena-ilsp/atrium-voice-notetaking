import { useMemo, useEffect, useState } from 'react';
import DataTable from './DataTable';
import { useNavigate } from 'react-router-dom';
import { CircleCheck,OctagonAlert,Square,SquareCheckBig  } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authenticatedFetchJson } from '../utils/api';

import Tooltip from './Tooltip';

import Export from './Export';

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

const selectedIds=selectedRows.join(',');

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
      {
        id:'annotation',
        accessorKey: 'Annotation exists',
        header: 'Annotation',
        cell: (info) => {
          const hasAnnotation = !!info.getValue();
          if (!hasAnnotation) return <Tooltip text="Annotation not exists"><OctagonAlert size="20" color='#d42c35'/></Tooltip>;
          return(
            <div className="relative group inline-flex text-center">
              <Tooltip text="Annotation exists">
                <CircleCheck color="#35b135" />
              </Tooltip>              
            </div>
          )
        },
        size: 300,
        meta: { hideOnMobile: true },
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
                  width: "20px",   // bigger checkbox
                  height: "20px",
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
      <h2 className="text-xl font-semibold mb-6">Context Forms</h2>
      
      {loading && <div>Loading...</div>}
      {error && <div className="text-red-600">{error}</div>}
      {!loading && !error &&
          <>
            <div className="w-full flex justify-end">
              <div className="fixed right-4 z-40 flex flex-col space-y-2 
              sm:flex-col sm:space-y-2 sm:w-40 
              md:static md:flex-row md:space-x-2 md:space-y-0 md:w-auto">
              {/* <div className='fixed right-4 z-40
                flex flex-col space-y-2
                sm:flex-col sm:space-y-2 sm:w-40
                md:static md:flex-row md:space-x-2 md:space-y-0 md:w-auto
                '> */}
                 <button
                  className={`bg-white text-gray-800 font-semibold rounded border-b-2 
                    border-b-${selectedRows.length === data.length ?'red':'green' }-500 
                    hover:border-b-${selectedRows.length === data.length ?'red':'green' }-600 
                    hover:bg-${selectedRows.length === data.length ?'red':'green' }-500 
                    hover:text-white 
                    hover:!border-${selectedRows.length === data.length ?'red':'green' }
                    shadow-md py-2 px-6 inline-flex items-center`}                  
                          onClick={() => {
                            if (selectedRows.length === data.length) {
                              setSelectedRows([]); // deselect all
                            } else {
                              setSelectedRows(data.map((row) => row.id)); // select all
                            }
                          }}
                  >
                  
                  <span class="mr-2">{selectedRows.length === data.length ? "Deselect All" : "Select All"}</span>
                  {selectedRows.length === data.length ? <Square size="18"/>:<SquareCheckBig size="18"/>}              
                </button>

                <Export ids={selectedIds} />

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