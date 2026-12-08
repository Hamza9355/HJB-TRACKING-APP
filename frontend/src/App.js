import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import { Toaster } from 'react-hot-toast';
import 'bootstrap/dist/css/bootstrap.min.css';
import Login from './pages/Auth/Login';
import Register from './pages/Auth/Register';
import Dashboard from './pages/Dashboard/Dashboard';
import Vehicles from './pages/Vehicles/Vehicles';
import RealTime from './pages/RealTime/RealTime';
import Fuel from './pages/Fuel/Fuel';
import Reports from './pages/Reports/Reports';
import TrackingMap from './pages/Maps/TrackingMap';
import ChatBot from './pages/ChatBot/ChatBot';
import Administration from './pages/Administration/Administration';
import Maintenance from './pages/Maintenance/MaintenanceAdvanced';
import DriversManagement from './pages/Admin/DriversManagement';
import Alerts from './pages/Alerts/Alerts';
import Trips from './pages/Trips/Trips';
import Inspections from './pages/Inspections/Inspections';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import { SocketProvider } from './context/SocketContext';
import theme from './theme';
import './App.css';

const PrivateRoute = () => (
  localStorage.getItem('token') ? <Outlet /> : <Navigate to="/login" replace />
);

const PublicRoute = ({ children }) => (
  localStorage.getItem('token') ? <Navigate to="/dashboard" replace /> : children
);

const MainLayout = ({ user }) => {
  const [sidebarOpen, setSidebarOpen] = useState(
    () => window.matchMedia('(min-width: 768px)').matches
  );
  const closeMobileSidebar = () => {
    if (window.innerWidth < 768) setSidebarOpen(false);
  };

  return (
    <div className="app-shell">
      <Sidebar open={sidebarOpen} onNavigate={closeMobileSidebar} />
      {sidebarOpen && <button className="sidebar-backdrop" onClick={closeMobileSidebar} aria-label="Fermer le menu" />}
      <div className="app-main">
        <Navbar toggleSidebar={() => setSidebarOpen((open) => !open)} user={user} />
        <main className="main-content"><Outlet /></main>
      </div>
    </div>
  );
};

function App() {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('user') || 'null');
    } catch (error) {
      console.error('Données utilisateur locales invalides:', error);
      localStorage.removeItem('user');
      return null;
    }
  });

  useEffect(() => {
    const syncUser = () => {
      try {
        setUser(JSON.parse(localStorage.getItem('user') || 'null'));
      } catch (error) {
        console.error('Impossible de relire le profil utilisateur:', error);
        setUser(null);
      }
    };
    window.addEventListener('auth-state-changed', syncUser);
    return () => window.removeEventListener('auth-state-changed', syncUser);
  }, []);

  return (
    <ThemeProvider theme={theme}>
      <SocketProvider>
        <Router>
          <Toaster position="top-right" toastOptions={{ duration: 4500 }} />
          <Routes>
            <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
            <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
            <Route element={<PrivateRoute />}>
              <Route element={<MainLayout user={user} />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/vehicles" element={<Vehicles />} />
                <Route path="/map" element={<TrackingMap />} />
                <Route path="/realtime" element={<RealTime />} />
                <Route path="/fuel" element={<Fuel />} />
                <Route path="/alerts" element={<Alerts />} />
                <Route path="/maintenance" element={<Maintenance />} />
                <Route path="/drivers" element={<DriversManagement />} />
                <Route path="/trips" element={<Trips />} />
                <Route path="/inspections" element={<Inspections />} />
                <Route path="/reports" element={<Reports />} />
                <Route path="/chatbot" element={<ChatBot />} />
                <Route path="/admin" element={<Administration />} />
              </Route>
            </Route>
            <Route path="/" element={<Navigate to={user ? '/dashboard' : '/login'} replace />} />
            <Route path="*" element={<Navigate to={user ? '/dashboard' : '/login'} replace />} />
          </Routes>
        </Router>
      </SocketProvider>
    </ThemeProvider>
  );
}

export default App;
