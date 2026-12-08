import React, { useCallback, useEffect, useState } from 'react';
import { Badge, Container, Dropdown, Nav, Navbar as BootstrapNavbar } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, BoxArrowRight, List } from 'react-bootstrap-icons';
import toast from 'react-hot-toast';
import { alertService, authService } from '../services/api';
import { useSocket } from '../context/SocketContext';
import './Navbar.css';

const Navbar = ({ toggleSidebar, user }) => {
  const navigate = useNavigate();
  const { socket } = useSocket();
  const [alerts, setAlerts] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);

  const loadAlerts = useCallback(async () => {
    if (!localStorage.getItem('token')) return;
    try {
      const response = await alertService.getAll({ résolu: false });
      setAlerts(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error('Erreur lors du chargement des notifications:', error);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  useEffect(() => {
    if (!socket) return undefined;
    socket.on('new_alert', loadAlerts);
    socket.on('alert-updated', loadAlerts);
    return () => {
      socket.off('new_alert', loadAlerts);
      socket.off('alert-updated', loadAlerts);
    };
  }, [socket, loadAlerts]);

  const handleLogout = () => {
    authService.logout();
    window.dispatchEvent(new Event('auth-state-changed'));
    navigate('/login', { replace: true });
  };

  const firstName = user?.firstName || user?.first_name || user?.nom || 'Compte';
  const unreadCount = alerts.filter((alert) => !alert.lu).length;

  return (
    <BootstrapNavbar expand="lg" className="navbar-modern sticky-top">
      <Container fluid>
        <div className="navbar-start">
          <button className="sidebar-toggle" onClick={toggleSidebar} aria-label="Ouvrir ou fermer le menu">
            <List size={23} />
          </button>
          <BootstrapNavbar.Brand as={Link} to="/dashboard" className="navbar-brand">
            <span>SFED-TRAKING</span>
            <small>Gestion de flotte</small>
          </BootstrapNavbar.Brand>
        </div>
        <BootstrapNavbar.Toggle aria-controls="trackinova-navbar" />
        <BootstrapNavbar.Collapse id="trackinova-navbar">
          <Nav className="ms-auto align-items-center gap-2">
            <div className="notification-anchor">
              <button
                type="button"
                className="notification-button"
                aria-label={`Notifications (${unreadCount} non lues)`}
                aria-expanded={showNotifications}
                onClick={() => setShowNotifications((value) => !value)}
              >
                <Bell size={20} />
                {unreadCount > 0 && <Badge bg="danger">{unreadCount > 99 ? '99+' : unreadCount}</Badge>}
              </button>
              {showNotifications && (
                <div className="notifications-panel">
                  <div className="notifications-header">
                    <strong>Alertes ouvertes</strong>
                    <button className="notifications-close" onClick={() => setShowNotifications(false)} aria-label="Fermer">×</button>
                  </div>
                  <div className="notifications-body">
                    {alerts.length === 0 ? (
                      <p className="text-muted text-center py-3 mb-0">Aucune alerte à traiter.</p>
                    ) : alerts.slice(0, 6).map((alert) => (
                      <button
                        key={alert._id}
                        className="notification-item"
                        onClick={() => {
                          setShowNotifications(false);
                          navigate('/alerts');
                        }}
                      >
                        <span>{alert.titre}</span>
                        <small>{alert.vehicleId?.registration_number || 'Voiture'} · {alert.type}</small>
                      </button>
                    ))}
                  </div>
                  <Link className="notifications-footer" to="/alerts" onClick={() => setShowNotifications(false)}>
                    Consulter toutes les alertes
                  </Link>
                </div>
              )}
            </div>

            <Dropdown align="end">
              <Dropdown.Toggle variant="light" id="account-menu" className="user-dropdown">
                <span className="avatar-circle">{firstName.slice(0, 1).toUpperCase()}</span>
                <span className="user-name">{firstName}</span>
              </Dropdown.Toggle>
              <Dropdown.Menu>
                <Dropdown.Item as={Link} to="/admin">Administration</Dropdown.Item>
                <Dropdown.Divider />
                <Dropdown.Item onClick={handleLogout} className="text-danger">
                  <BoxArrowRight className="me-2" /> Déconnexion
                </Dropdown.Item>
              </Dropdown.Menu>
            </Dropdown>
          </Nav>
        </BootstrapNavbar.Collapse>
      </Container>
    </BootstrapNavbar>
  );
};

export default Navbar;
