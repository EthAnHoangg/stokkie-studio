
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom';
import App from './src/App';
import { Landing } from './src/pages/Landing';
import { ThemeProvider } from './src/contexts/ThemeContext';

function Router() {
  const navigate = useNavigate();

  const handleEnterApp = () => {
    navigate('/app');
  };

  return (
    <Routes>
      <Route path="/" element={<Landing onEnterApp={handleEnterApp} />} />
      <Route path="/app" element={<App />} />
    </Routes>
  );
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <Router />
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>
);
