import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Button, Table, Badge, Modal, Form } from 'react-bootstrap';
import axios from 'axios';
import toast from 'react-hot-toast';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

/**
 * Dashboard Administrateur - Vue Complète
 */
const AdminDashboard = () => {
  const [stats, setStats] = useState({});
  const [users, setUsers] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [showUserModal, setShowUserModal] = useState(false);
  const [newUser, setNewUser] = useState({ firstName: '', lastName: '', email: '', role: 'VIEWER' });
  const [loading, setLoading] = useState(true);

  const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      const [usersRes, driversRes, vehiclesRes, alertsRes] = await Promise.all([
        axios.get(`${API_URL}/auth/users`),
        axios.get(`${API_URL}/drivers/stats/summary`),
        axios.get(`${API_URL}/vehicles`),
        axios.get(`${API_URL}/alerts`)
      ]);

      setUsers(usersRes.data);
      setDrivers(driversRes.data);
      setVehicles(vehiclesRes.data);
      setAlerts(alertsRes.data);

      // Calculer stats
      setStats({
        total_users: usersRes.data.length,
        total_drivers: driversRes.data.total || 0,
        active_drivers: driversRes.data.actifs || 0,
        total_vehicles: vehiclesRes.data.length,
        unresolved_alerts: alertsRes.data.filter(a => !a.résolu).length,
        critical_alerts: alertsRes.data.filter(a => a.sévérité === 'critique' && !a.résolu).length
      });

      setLoading(false);
    } catch (error) {
      console.error('Erreur chargement dashboard:', error);
      toast.error('Erreur lors du chargement');
      setLoading(false);
    }
  };

  const handleAddUser = async () => {
    try {
      await axios.post(`${API_URL}/auth/register`, newUser);
      toast.success('Utilisateur créé');
      setShowUserModal(false);
      setNewUser({ firstName: '', lastName: '', email: '', role: 'VIEWER' });
      loadDashboardData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Erreur création utilisateur');
    }
  };

  if (loading) {
    return <div className="text-center mt-5"><div className="spinner-border"></div></div>;
  }

  return (
    <Container fluid className="py-4">
      {/* Header */}
      <Row className="mb-4">
        <Col>
          <h1>⚙️ Dashboard Administrateur</h1>
          <p className="text-muted">Gestion complète du système</p>
        </Col>
      </Row>

      {/* KPI Cards */}
      <Row className="mb-4">
        <Col md={3} className="mb-3">
          <Card className="bg-primary text-white">
            <Card.Body>
              <h6 className="card-title">Utilisateurs</h6>
              <h2>{stats.total_users}</h2>
              <small>Actifs et inactifs</small>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3} className="mb-3">
          <Card className="bg-success text-white">
            <Card.Body>
              <h6 className="card-title">Chauffeurs</h6>
              <h2>{stats.active_drivers}/{stats.total_drivers}</h2>
              <small>Actifs / Total</small>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3} className="mb-3">
          <Card className="bg-info text-white">
            <Card.Body>
              <h6 className="card-title">Véhicules</h6>
              <h2>{stats.total_vehicles}</h2>
              <small>En circulation</small>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3} className="mb-3">
          <Card className="bg-danger text-white">
            <Card.Body>
              <h6 className="card-title">Alertes Critiques</h6>
              <h2>{stats.critical_alerts}</h2>
              <small>Non résolues</small>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Section Utilisateurs */}
      <Row className="mb-4">
        <Col>
          <Card>
            <Card.Header className="d-flex justify-content-between align-items-center">
              <h5 className="mb-0">👥 Gestion Utilisateurs</h5>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setShowUserModal(true)}
              >
                + Nouvel utilisateur
              </Button>
            </Card.Header>
            <Card.Body>
              <Table hover responsive>
                <thead>
                  <tr>
                    <th>Nom</th>
                    <th>Email</th>
                    <th>Rôle</th>
                    <th>Statut</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.slice(0, 5).map(user => (
                    <tr key={user._id}>
                      <td>{user.firstName} {user.lastName}</td>
                      <td>{user.email}</td>
                      <td>
                        <Badge bg="info">{user.role}</Badge>
                      </td>
                      <td>
                        <Badge bg={user.statut === 'actif' ? 'success' : 'secondary'}>
                          {user.statut}
                        </Badge>
                      </td>
                      <td>
                        <Button variant="outline-sm" size="sm" className="me-2">Éditer</Button>
                        <Button variant="outline-danger" size="sm">Supprimer</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Section Alertes */}
      <Row className="mb-4">
        <Col md={6}>
          <Card>
            <Card.Header>
              <h5 className="mb-0">🔔 Alertes Récentes</h5>
            </Card.Header>
            <Card.Body>
              {alerts.slice(0, 5).map(alert => (
                <div key={alert._id} className="mb-3 pb-3 border-bottom">
                  <div className="d-flex justify-content-between align-items-start">
                    <div>
                      <h6 className="mb-1">{alert.titre}</h6>
                      <small className="text-muted">{alert.description}</small>
                    </div>
                    <Badge bg={
                      alert.sévérité === 'critique' ? 'danger' :
                      alert.sévérité === 'élevée' ? 'warning' :
                      alert.sévérité === 'moyenne' ? 'info' : 'secondary'
                    }>
                      {alert.sévérité}
                    </Badge>
                  </div>
                </div>
              ))}
            </Card.Body>
          </Card>
        </Col>

        <Col md={6}>
          <Card>
            <Card.Header>
              <h5 className="mb-0">📊 Alertes par Type</h5>
            </Card.Header>
            <Card.Body>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={[
                      { name: 'Vitesse', value: alerts.filter(a => a.type === 'vitesse').length },
                      { name: 'Maintenance', value: alerts.filter(a => a.type === 'maintenance').length },
                      { name: 'Carburant', value: alerts.filter(a => a.type === 'carburant').length },
                      { name: 'Autres', value: alerts.filter(a => !['vitesse', 'maintenance', 'carburant'].includes(a.type)).length }
                    ]}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, value }) => `${name}: ${value}`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    <Cell fill="#FF6B6B" />
                    <Cell fill="#4ECDC4" />
                    <Cell fill="#45B7D1" />
                    <Cell fill="#FFA07A" />
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Modal Nouvel Utilisateur */}
      <Modal show={showUserModal} onHide={() => setShowUserModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>Ajouter Utilisateur</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form>
            <Form.Group className="mb-3">
              <Form.Label>Prénom</Form.Label>
              <Form.Control
                value={newUser.firstName}
                onChange={(e) => setNewUser({...newUser, firstName: e.target.value})}
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Nom</Form.Label>
              <Form.Control
                value={newUser.lastName}
                onChange={(e) => setNewUser({...newUser, lastName: e.target.value})}
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Email</Form.Label>
              <Form.Control
                type="email"
                value={newUser.email}
                onChange={(e) => setNewUser({...newUser, email: e.target.value})}
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Rôle</Form.Label>
              <Form.Select
                value={newUser.role}
                onChange={(e) => setNewUser({...newUser, role: e.target.value})}
              >
                <option>ADMIN</option>
                <option>MANAGER</option>
                <option>OPERATOR</option>
                <option>VIEWER</option>
              </Form.Select>
            </Form.Group>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowUserModal(false)}>Annuler</Button>
          <Button variant="primary" onClick={handleAddUser}>Ajouter</Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default AdminDashboard;
