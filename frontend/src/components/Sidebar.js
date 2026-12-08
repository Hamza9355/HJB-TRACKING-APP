import React from 'react';
import { Nav } from 'react-bootstrap';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AssessmentOutlined,
  AssignmentOutlined,
  BuildOutlined,
  DashboardOutlined,
  DirectionsCarOutlined,
  GroupsOutlined,
  LocalGasStationOutlined,
  MapOutlined,
  NotificationsActiveOutlined,
  SmartToyOutlined,
  TimelineOutlined,
  FactCheckOutlined,
} from '@mui/icons-material';
import TrackInovaLogo from './TrackInovaLogo';
import './Sidebar.css';

const menuItems = [
  { text: 'Tableau de bord', path: '/dashboard', icon: <DashboardOutlined /> },
  { text: 'Voitures', path: '/vehicles', icon: <DirectionsCarOutlined /> },
  { text: 'Carte', path: '/map', icon: <MapOutlined /> },
  { text: 'Temps réel', path: '/realtime', icon: <TimelineOutlined /> },
  { text: 'Carburant', path: '/fuel', icon: <LocalGasStationOutlined /> },
  { text: 'Alertes', path: '/alerts', icon: <NotificationsActiveOutlined /> },
  { text: 'Maintenance', path: '/maintenance', icon: <BuildOutlined /> },
  { text: 'Chauffeurs', path: '/drivers', icon: <GroupsOutlined /> },
  { text: 'Trajets', path: '/trips', icon: <AssignmentOutlined /> },
  { text: 'Inspections', path: '/inspections', icon: <FactCheckOutlined /> },
  { text: 'Rapports', path: '/reports', icon: <AssessmentOutlined /> },
  { text: 'Assistant IA', path: '/chatbot', icon: <SmartToyOutlined /> },
];

const Sidebar = ({ open, onNavigate }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const isActive = (path) => (
    location.pathname === path || (path !== '/dashboard' && location.pathname.startsWith(`${path}/`))
  );

  const selectPage = (path) => {
    navigate(path);
    if (onNavigate) onNavigate();
  };

  return (
    <aside className={`sidebar ${open ? 'open' : 'closed'}`} aria-label="Navigation principale">
      <Nav className="sidebar-content flex-column">
        <button className="sidebar-brand" onClick={() => selectPage('/dashboard')} aria-label="SFED-TRAKING, accueil">
          <TrackInovaLogo size="small" />
        </button>
        <div className="nav-section-title">{open ? 'GESTION DE FLOTTE' : 'MENU'}</div>
        {menuItems.map((item) => (
          <Nav.Link
            key={item.path}
            onClick={() => selectPage(item.path)}
            className={`nav-item ${isActive(item.path) ? 'active' : ''}`}
            aria-label={item.text}
            title={!open ? item.text : undefined}
          >
            <span className="nav-icon">{item.icon}</span>
            {open && <span className="nav-text">{item.text}</span>}
          </Nav.Link>
        ))}
        <div className="sidebar-spacer" />
        <Nav.Link
          onClick={() => selectPage('/admin')}
          className={`nav-item ${isActive('/admin') ? 'active' : ''}`}
          aria-label="Administration"
          title={!open ? 'Administration' : undefined}
        >
          <span className="nav-icon">⚙</span>
          {open && <span className="nav-text">Administration</span>}
        </Nav.Link>
        {open && <div className="sidebar-footer">Suivi intelligent de votre flotte</div>}
      </Nav>
    </aside>
  );
};

export default Sidebar;
