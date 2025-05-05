import { useMemo, useEffect, useState } from 'react';
import DataTable from './DataTable';

export default function FormSubmissionsTable() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchSheets = async () => {
      setLoading(true);
      setError(null);
      try {
        const token = localStorage.getItem('token');
        const apiBase = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000').trim();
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

  const columns = useMemo(
    () => [
      {
        accessorKey: 'id',
        header: 'ID',
        size: 60,
      },
      {
        accessorKey: 'title',
        header: 'Title',
        size: 200,
      },
      {
        accessorKey: 'description',
        header: 'Description',
        cell: (info) => {
          const message = info.getValue();
          return message.length > 80 ? `${message.substring(0, 80)}...` : message;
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
    ],
    []
  );

  return (
    <div className="w-full">
      <h2 className="text-2xl font-bold mb-4">Form Submissions</h2>
      {loading && <div>Loading...</div>}
      {error && <div className="text-red-600">{error}</div>}
      {!loading && !error && <DataTable data={data} columns={columns} />}
    </div>
  );
} 