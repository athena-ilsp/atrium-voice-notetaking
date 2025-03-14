import { createContext, useState, useContext } from 'react';

// Sample data for initial state
const initialFormSubmissions = [
  { 
    id: 1, 
    date: new Date('2023-05-15').toISOString(), 
    field1: 'John Doe', 
    field2: 'john@example.com', 
    field3: 'Product inquiry', 
    field4: 'I would like more information about your services.' 
  },
  { 
    id: 2, 
    date: new Date('2023-05-16').toISOString(), 
    field1: 'Jane Smith', 
    field2: 'jane@example.com', 
    field3: 'Support request', 
    field4: 'I need help with my recent purchase.' 
  },
  { 
    id: 3, 
    date: new Date('2023-05-17').toISOString(), 
    field1: 'Bob Johnson', 
    field2: 'bob@example.com', 
    field3: 'Feedback', 
    field4: 'Your product is amazing! I love the features.' 
  },
  { 
    id: 4, 
    date: new Date('2023-05-18').toISOString(), 
    field1: 'Alice Brown', 
    field2: 'alice@example.com', 
    field3: 'Partnership', 
    field4: 'I would like to discuss a potential partnership opportunity.' 
  },
  { 
    id: 5, 
    date: new Date('2023-05-19').toISOString(), 
    field1: 'Charlie Wilson', 
    field2: 'charlie@example.com', 
    field3: 'Job application', 
    field4: 'I am interested in the open position at your company.' 
  },
  { 
    id: 6, 
    date: new Date('2023-05-20').toISOString(), 
    field1: 'Diana Miller', 
    field2: 'diana@example.com', 
    field3: 'Feature request', 
    field4: 'It would be great if you could add this feature to your product.' 
  },
  { 
    id: 7, 
    date: new Date('2023-05-21').toISOString(), 
    field1: 'Edward Davis', 
    field2: 'edward@example.com', 
    field3: 'Bug report', 
    field4: 'I found a bug in your application. Here are the details.' 
  },
  { 
    id: 8, 
    date: new Date('2023-05-22').toISOString(), 
    field1: 'Fiona Clark', 
    field2: 'fiona@example.com', 
    field3: 'Subscription inquiry', 
    field4: 'I would like to know more about your subscription plans.' 
  },
  { 
    id: 9, 
    date: new Date('2023-05-23').toISOString(), 
    field1: 'George White', 
    field2: 'george@example.com', 
    field3: 'Billing question', 
    field4: 'I have a question about my recent invoice.' 
  },
  { 
    id: 10, 
    date: new Date('2023-05-24').toISOString(), 
    field1: 'Hannah Green', 
    field2: 'hannah@example.com', 
    field3: 'General inquiry', 
    field4: 'I have a few questions about your company.' 
  },
  { 
    id: 11, 
    date: new Date('2023-05-25').toISOString(), 
    field1: 'Ian Black', 
    field2: 'ian@example.com', 
    field3: 'Technical support', 
    field4: 'I need help with a technical issue I am experiencing.' 
  },
  { 
    id: 12, 
    date: new Date('2023-05-26').toISOString(), 
    field1: 'Julia Reed', 
    field2: 'julia@example.com', 
    field3: 'Return request', 
    field4: 'I would like to return a product I purchased recently.' 
  }
];

const FormContext = createContext();

export function FormProvider({ children }) {
  const [formSubmissions, setFormSubmissions] = useState(initialFormSubmissions);

  const addFormSubmission = (formData) => {
    const newSubmission = {
      id: formSubmissions.length + 1,
      date: new Date().toISOString(),
      ...formData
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