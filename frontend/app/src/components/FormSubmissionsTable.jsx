import { useMemo, useEffect, useState } from 'react';
import DataTable from './DataTable';
import { useNavigate } from 'react-router-dom';
import { Edit, Eye, Mic, Volume2 } from 'lucide-react';



export default function FormSubmissionsTable() {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const navigate = useNavigate();

    useEffect(() => {
        const fetchSheets = async () => {
            setLoading(true);
            setError(null);
            try {
                const token = localStorage.getItem('token');
                const apiBase = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:9500').trim();
                const response = await fetch(`${apiBase}/context-sheets/`, {
                    headers: {
                        'Authorization': token,
                    },
                });
                if (!response.ok) throw new Error('Failed to fetch context sheets');
                const sheets = await response.json();
                setData(sheets);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };
        fetchSheets();
    }, []);

    const handleRowClick = (row) => {
        const path = `/voice-form/${row.id}`;
        console.log('Navigating to:', path);
        navigate(path);
    };


    const [selectedRows, setSelectedRows] = useState([]);

    const handleRowSelect = (id) => {
        setSelectedRows((prev) =>
            prev.includes(id) ? prev.filter((rowId) => rowId !== id) : [...prev, id]
        );
    };

    const exportToCSV = () => {

        const selectedData = data.filter((row) => selectedRows.includes(row.id));

        if (selectedRows.length === 0) {
            alert('Please select at least one row to export.');
            return;
        }

        const csvContent = [
            ['dctermcs:identifier', 'dcterms:description', 'cidoc-crm:P67i_is_referred_to_by'],
            ...selectedData.map((row) => [`"${row.id}"`, `"${row.description}"`, `"${row.interpretation}"`]),
        ]
            .map((e) => e.join(','))
            .join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.setAttribute('download', 'selected_rows.csv');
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
            {
                accessorKey: 'title',
                header: 'Ctx Number',
                size: 200,
            },
            {
                accessorKey: 'description',
                header: 'Description',
                cell: (info) => {
                    const message = info.getValue();
                    return message && message.length > 80 ? `${message.substring(0, 80)}...` : message;
                },
                size: 300,
            },
            {
                accessorKey: 'interpretation',
                header: 'Interpretation',
                cell: (info) => {
                    const message = info.getValue();
                    return message && message.length > 80 ? `${message.substring(0, 80)}...` : message;
                },
                size: 300,
            },
            {
                accessorKey: 'created_by',
                header: 'Created By',
                size: 100,
            },
            {
                accessorKey: 'created_at',
                header: 'Created At',
                cell: (info) => new Date(info.getValue()).toLocaleString(),
                size: 180,
            },
            {
                accessorKey: 'recording_filename',
                header: 'Recording',
                cell: (info) => {
                    const hasRecording = !!info.getValue();
                    const canEdit = info.row.original.can_edit;

                    if (!hasRecording) {
                        return (
                            <span className="text-gray-400 text-xs px-2.5 py-0.5 flex items-center">
                                None
                            </span>
                        );
                    }

                    return (
                        <div className="relative group inline-flex">
                            <span className={`${canEdit ? 'bg-purple-100 text-purple-800' : 'bg-gray-100 text-gray-600'} text-xs font-medium px-2.5 py-0.5 rounded-full flex items-center`}>
                                <Volume2 className="h-3 w-3 mr-1" />
                                {canEdit ? 'Playable' : 'Restricted'}
                            </span>
                            <div className="invisible group-hover:visible absolute z-10 w-48 p-2 mt-1 text-xs bg-black text-white rounded shadow-lg">
                                {canEdit
                                    ? 'You can play this recording since you created it'
                                    : 'Only the creator can play this recording'}
                            </div>
                        </div>
                    );
                },
                size: 110,
            },
            {
                accessorKey: 'can_edit',
                header: 'Access',
                cell: (info) => (

                    info.getValue() ? (
                        <span className="bg-green-100 text-green-800 text-xs font-medium px-2.5 py-0.5 rounded-full  items-center inline-flex">
                            <Edit className="h-3 w-3 mr-1" /> Edit
                        </span>
                    ) : (
                        <span className="bg-gray-100 text-gray-800 text-xs font-medium px-2.5 py-0.5 rounded-full  items-center inline-flex">
                            <Eye className="h-3 w-3 mr-1" /> View
                        </span>
                    )

                ),
                size: 100,
            },
            {
                id: 'select',
                header: 'Export',
                cell: ({ row }) => {

                    const isChecked = selectedRows.includes(row.original.id);
                    console.log(isChecked);
                    return (
                        <input
                            key={row.original.id + (selectedRows.includes(row.original.id) ? '-checked' : '-unchecked')}
                            type="checkbox"
                            checked={selectedRows.includes(row.original.id)}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => handleRowSelect(row.original.id)}

                        />
                    );

                },
                size: 50,
            }

        ],
        [selectedRows]
    );

    return (
        <div className="w-full">
            <h2 className="text-2xl font-bold mb-4">Form Submissions</h2>

            {loading && <div>Loading...</div>}
            {error && <div className="text-red-600">{error}</div>}
            {!loading && !error &&
                <>
                    <div className='text-end'>
                        <button className="text-white" onClick={exportToCSV}>Export CSV</button>
                    </div>
                    <DataTable data={data} columns={columns} onRowClick={handleRowClick} />

                </>
            }
        </div>
    );
} 