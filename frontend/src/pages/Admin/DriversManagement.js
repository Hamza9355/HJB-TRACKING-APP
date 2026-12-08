import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Table, Button, Badge, Modal, Form, Alert } from 'react-bootstrap';
import toast from 'react-hot-toast';
import { driverService } from '../../services/api';

const DriversManagement = () => {
  const [drivers, setDrivers] = useState([]);
  const [selectedDriver, setSelectedDriver] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [formData, setFormData] = useState({
    nom: '',
    prénom: '',
    email: '',
    téléphone: '',
    numéro_permis: '',
    date_naissance: '',
    adresse: '',
    date_embauche: new Date().toISOString().split('T')[0]
  });

  useEffect(() => {
    loadDrivers();
  }, []);

  const loadDrivers = async () => {
    try {
      const response = await driverService.getAll();
      setDrivers(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error('Erreur chargement chauffeurs:', error);
      toast.error('Erreur chargement chauffeurs');
    }
  };

  const handleAddDriver = async () => {
    try {
      if (!formData.nom || !formData.email || !formData.numéro_permis) {
        toast.error('Remplissez tous les champs');
        return;
      }

      await driverService.create(formData);
      toast.success('Chauffeur ajouté');
      setShowModal(false);
      setFormData({
        nom: '',
        prénom: '',
        email: '',
        téléphone: '',
        numéro_permis: '',
        date_naissance: '',
        adresse: '',
        date_embauche: new Date().toISOString().split('T')[0]
      });
      loadDrivers();
    } catch (error) {
      toast.error('Erreur ajout chauffeur');
    }
  };

  const handleDeleteDriver = async (id) => {
    if (window.confirm('Êtes-vous sûr?')) {
      try {
        await driverService.delete(id);
        toast.success('Chauffeur supprimé');
        loadDrivers();
      } catch (error) {
        toast.error('Erreur suppression');
      }
    }
  };

  return (
    <Container fluid className="py-4">
      {/* Header */}
      <Row className="mb-4">
        <Col>
          <h1>👥 Gestion des Chauffeurs</h1>
        </Col>
        <Col className="text-end">
          <Button
            variant="primary"
            size="lg"
            onClick={() => setShowModal(true)}
          >
            + Ajouter Chauffeur
          </Button>
        </Col>
      </Row>

      {/* Stats */}
      <Row className="mb-4">
        <Col md={4}>
          <Card>
            <Card.Body className="text-center">
              <h2 className="text-primary">{drivers.length}</h2>
              <p className="text-muted">Total Chauffeurs</p>
            </Card.Body>
          </Card>
        </Col>
        <Col md={4}>
          <Card>
            <Card.Body className="text-center">
              <h2 className="text-success">{drivers.filter(d => d.statut === 'actif').length}</h2>
              <p className="text-muted">Actifs</p>
            </Card.Body>
          </Card>
        </Col>
        <Col md={4}>
          <Card>
            <Card.Body className="text-center">
              <h2 className="text-warning">{drivers.filter(d => d.score_sécurité < 75).length}</h2>
              <p className="text-muted">À Améliorer</p>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Table */}
      <Card>
        <Card.Body>
          <Table hover responsive>
            <thead>
              <tr>
                <th>Nom</th>
                <th>Email</th>
                <th>Permis</th>
                <th>Statut</th>
                <th>Score Sécurité</th>
                <th>Infractions</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {drivers.map(driver => (
                <tr key={driver._id}>
                  <td>
                    <strong>{driver.nom} {driver.prénom}</strong>
                  </td>
                  <td>{driver.email}</td>
                  <td>
                    {driver.numéro_permis}
                    <br />
                    <small className={new Date(driver.date_expiration_permis) < new Date() ? 'text-danger' : 'text-muted'}>
                      Exp: {new Date(driver.date_expiration_permis).toLocaleDateString()}
                    </small>
                  </td>
                  <td>
                    <Badge bg={driver.statut === 'actif' ? 'success' : 'secondary'}>
                      {driver.statut}
                    </Badge>
                  </td>
                  <td>
                    <div className="d-flex align-items-center gap-2">
                      <div className="flex-grow-1 bg-light rounded p-2">
                        <div
                          style={{
                            width: `${driver.score_sécurité}%`,
                            height: '20px',
                            backgroundColor: driver.score_sécurité > 85 ? '#28a745' :
                                            driver.score_sécurité > 70 ? '#ffc107' : '#dc3545',
                            borderRadius: '3px'
                          }}
                        ></div>
                      </div>
                      <span className="fw-bold">{driver.score_sécurité}%</span>
                    </div>
                  </td>
                  <td>
                    <Badge bg={driver.infractions?.length > 0 ? 'danger' : 'success'}>
                      {driver.infractions?.length || 0}
                    </Badge>
                  </td>
                  <td>
                    <Button
                      variant="outline-info"
                      size="sm"
                      className="me-2"
                      onClick={() => {
                        setSelectedDriver(driver);
                        setShowDetailsModal(true);
                      }}
                    >
                      📋 Détails
                    </Button>
                    <Button
                      variant="outline-danger"
                      size="sm"
                      onClick={() => handleDeleteDriver(driver._id)}
                    >
                      🗑️
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card.Body>
      </Card>

      {/* Modal Ajouter Chauffeur */}
      <Modal show={showModal} onHide={() => setShowModal(false)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>Ajouter un Chauffeur</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Nom *</Form.Label>
                  <Form.Control
                    value={formData.nom}
                    onChange={(e) => setFormData({...formData, nom: e.target.value})}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Prénom</Form.Label>
                  <Form.Control
                    value={formData.prénom}
                    onChange={(e) => setFormData({...formData, prénom: e.target.value})}
                  />
                </Form.Group>
              </Col>
            </Row>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Email *</Form.Label>
                  <Form.Control
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({...formData, email: e.target.value})}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Téléphone</Form.Label>
                  <Form.Control
                    value={formData.téléphone}
                    onChange={(e) => setFormData({...formData, téléphone: e.target.value})}
                  />
                </Form.Group>
              </Col>
            </Row>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Numéro Permis *</Form.Label>
                  <Form.Control
                    value={formData.numéro_permis}
                    onChange={(e) => setFormData({...formData, numéro_permis: e.target.value})}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Date Naissance</Form.Label>
                  <Form.Control
                    type="date"
                    value={formData.date_naissance}
                    onChange={(e) => setFormData({...formData, date_naissance: e.target.value})}
                  />
                </Form.Group>
              </Col>
            </Row>
            <Form.Group className="mb-3">
              <Form.Label>Adresse</Form.Label>
              <Form.Control
                value={formData.adresse}
                onChange={(e) => setFormData({...formData, adresse: e.target.value})}
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Date Embauche</Form.Label>
              <Form.Control
                type="date"
                value={formData.date_embauche}
                onChange={(e) => setFormData({...formData, date_embauche: e.target.value})}
              />
            </Form.Group>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowModal(false)}>Annuler</Button>
          <Button variant="primary" onClick={handleAddDriver}>Ajouter</Button>
        </Modal.Footer>
      </Modal>

      {/* Modal Détails Chauffeur */}
      {selectedDriver && (
        <Modal show={showDetailsModal} onHide={() => setShowDetailsModal(false)} size="lg">
          <Modal.Header closeButton>
            <Modal.Title>{selectedDriver.nom} {selectedDriver.prénom}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Row className="mb-4">
              <Col md={6}>
                <p><strong>Email:</strong> {selectedDriver.email}</p>
                <p><strong>Téléphone:</strong> {selectedDriver.téléphone}</p>
                <p><strong>Permis:</strong> {selectedDriver.numéro_permis}</p>
              </Col>
              <Col md={6}>
                <p><strong>Statut:</strong> <Badge bg={selectedDriver.statut === 'actif' ? 'success' : 'secondary'}>{selectedDriver.statut}</Badge></p>
                <p><strong>Score Sécurité:</strong> <strong style={{color: selectedDriver.score_sécurité > 85 ? '#28a745' : selectedDriver.score_sécurité > 70 ? '#ffc107' : '#dc3545'}}>{selectedDriver.score_sécurité}%</strong></p>
                <p><strong>Infractions:</strong> {selectedDriver.infractions?.length || 0}</p>
              </Col>
            </Row>

            {selectedDriver.infractions && selectedDriver.infractions.length > 0 && (
              <>
                <h6>Infractions Récentes:</h6>
                {selectedDriver.infractions.slice(-3).map((infr, idx) => (
                  <Alert key={idx} variant={
                    infr.sévérité === 'critique' ? 'danger' :
                    infr.sévérité === 'majeure' ? 'warning' : 'info'
                  }>
                    <strong>{infr.type}</strong> - {new Date(infr.date).toLocaleDateString()}
                  </Alert>
                ))}
              </>
            )}
          </Modal.Body>
        </Modal>
      )}
    </Container>
  );
};

export default DriversManagement;
