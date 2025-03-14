import { useState } from 'react';
import { useFormContext } from '../context/FormContext';

function FormPage() {
  const [formData, setFormData] = useState({
    field1: '',
    field2: '',
    field3: '',
    field4: ''
  });
  const [submitted, setSubmitted] = useState(false);
  
  const { addFormSubmission } = useFormContext();

  const handleSubmit = (e) => {
    e.preventDefault();
    console.log('Form submitted:', formData);
    
    // Add form submission to context
    addFormSubmission(formData);
    
    // Show success message
    setSubmitted(true);
    
    // Reset form after 3 seconds
    setTimeout(() => {
      setFormData({ field1: "", field2: "", field3: "", field4: "" });
      setSubmitted(false);
    }, 3000);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prevData => ({
      ...prevData,
      [name]: value
    }));
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-6">Contact Form</h1>
      
      {submitted && (
        <div className="mb-6 bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded relative" role="alert">
          <strong className="font-bold">Success!</strong>
          <span className="block sm:inline"> Your form has been submitted successfully.</span>
        </div>
      )}
      
      <form onSubmit={handleSubmit} className="max-w-lg bg-white shadow-md rounded-lg p-6">
        <div className="mb-4">
          <label htmlFor="field1" className="block text-gray-700 mb-2">Name</label>
          <input
            type="text"
            id="field1"
            name="field1"
            value={formData.field1}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>
        <div className="mb-4">
          <label htmlFor="field2" className="block text-gray-700 mb-2">Email</label>
          <input
            type="email"
            id="field2"
            name="field2"
            value={formData.field2}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>
        <div className="mb-4">
          <label htmlFor="field3" className="block text-gray-700 mb-2">Subject</label>
          <input
            type="text"
            id="field3"
            name="field3"
            value={formData.field3}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>
        <div className="mb-4">
          <label htmlFor="field4" className="block text-gray-700 mb-2">Message</label>
          <textarea
            id="field4"
            name="field4"
            value={formData.field4}
            onChange={handleChange}
            rows="4"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          ></textarea>
        </div>
        <button
          type="submit"
          className="bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          Submit
        </button>
      </form>
    </div>
  );
}

export default FormPage; 