import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css'; 

import { AuthProvider } from './contexts/AuthContext'; 

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {/* تغليف التطبيق بالـ Provider ضروري لعمل useAuth() داخل App.tsx */}
    <AuthProvider>
      <App />
    </AuthProvider>
  </React.StrictMode>
);