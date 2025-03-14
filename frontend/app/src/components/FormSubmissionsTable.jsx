import { useMemo } from 'react';
import { useFormContext } from '../context/FormContext';
import DataTable from './DataTable';

export default function FormSubmissionsTable() {
  const { formSubmissions } = useFormContext();

  const columns = useMemo(
    () => [
      {
        accessorKey: 'id',
        header: 'ID',
        size: 60,
      },
      {
        accessorKey: 'date',
        header: 'Date',
        cell: (info) => new Date(info.getValue()).toLocaleString(),
        size: 180,
      },
      {
        accessorKey: 'field1',
        header: 'Name',
        size: 180,
      },
      {
        accessorKey: 'field2',
        header: 'Email',
        size: 220,
      },
      {
        accessorKey: 'field3',
        header: 'Type',
        size: 180,
      },
      {
        accessorKey: 'field4',
        header: 'Notes',
        cell: (info) => {
          const message = info.getValue();
          return message.length > 50 ? `${message.substring(0, 50)}...` : message;
        },
        size: 300,
      },
    ],
    []
  );

  return (
    <div className="w-full">
      <h2 className="text-2xl font-bold mb-4">Form Submissions</h2>
      <DataTable data={formSubmissions} columns={columns} />
    </div>
  );
} 