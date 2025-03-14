function AboutPage() {
  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-6">About this app</h1>
      <div className="prose max-w-none">
        <p className="text-lg mb-4">
          Lorem Ipsum....
        </p>
        <div className="mt-8">
          <h2 className="text-2xl font-bold mb-4">Our Technologies</h2>
          <ul className="list-disc pl-6 space-y-2">
            <li>React - For building interactive user interfaces</li>
            <li>Vite - For lightning-fast development experience</li>
            <li>Tailwind CSS - For beautiful, responsive designs</li>
            <li>React Router - For seamless navigation</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default AboutPage; 