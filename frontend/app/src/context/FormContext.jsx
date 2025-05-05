import { createContext, useState, useContext } from 'react';

// Sample data for initial state
const initialFormSubmissions = [
  {
    id: 1,
    title: 'Welcome to Atrium',
    description: 'This is a sample submission to demonstrate the new form structure.',
    created_by: 1,
    created_at: new Date('2023-05-15T10:00:00Z').toISOString(),
  },
  {
    id: 2,
    title: 'Feature Request',
    description: 'Please add support for dark mode in the next release.',
    created_by: 2,
    created_at: new Date('2023-05-16T14:30:00Z').toISOString(),
  },
  {
    id: 3,
    title: 'Bug Report',
    description: 'The voice form does not work on Firefox.',
    created_by: 3,
    created_at: new Date('2023-05-17T09:15:00Z').toISOString(),
  },
];

const FormContext = createContext();

export function FormProvider({ children }) {
  const [formSubmissions, setFormSubmissions] = useState(initialFormSubmissions);

  const addFormSubmission = (formData) => {
    const newSubmission = {
      id: formSubmissions.length + 1,
      title: formData.title,
      description: formData.description,
      created_by: formData.created_by,
      created_at: formData.created_at,
    };
    setFormSubmissions([...formSubmissions, newSubmission]);
  };

  return (
    <FormContext.Provider value={{ formSubmissions, addFormSubmission }}>
      {children}
    </FormContext.Provider>
  );
}

export function useFormContext() {
  return useContext(FormContext);
} 