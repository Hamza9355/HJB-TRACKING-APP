import React, { useState } from 'react';
import { DialogTitle, DialogContent, DialogActions, TextField, Button, MenuItem, Box } from '@mui/material';

const VehicleForm = ({ vehicle, onSubmit, onCancel }) => {
  const [formData, setFormData] = useState({
    type: 'VOITURE_SERVICE',
    registration_number: '',
    model: '',
    manufacturer: '',
    status: 'ACTIF',
    year: new Date().getFullYear(),
    ...vehicle,
    type: 'VOITURE_SERVICE',
  });

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((current) => ({
      ...current,
      [name]: name === 'year' ? Number(value) : value,
    }));
  };

  const handleSubmit = () => {
    if (!formData.registration_number.trim()) return;
    onSubmit({ ...formData, type: 'VOITURE_SERVICE' });
  };

  return (
    <>
      <DialogTitle>{vehicle ? 'Modifier la voiture de service' : 'Ajouter une voiture de service'}</DialogTitle>
      <DialogContent sx={{ pt: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField
            fullWidth
            label="Immatriculation"
            name="registration_number"
            value={formData.registration_number}
            onChange={handleChange}
            required
            autoFocus
          />
          <TextField
            fullWidth
            label="Marque"
            name="manufacturer"
            value={formData.manufacturer}
            onChange={handleChange}
          />
          <TextField
            fullWidth
            label="Modèle"
            name="model"
            value={formData.model}
            onChange={handleChange}
          />
          <TextField
            fullWidth
            label="Année"
            name="year"
            type="number"
            inputProps={{ min: 1900, max: new Date().getFullYear() + 1 }}
            value={formData.year}
            onChange={handleChange}
          />
          <TextField
            select
            fullWidth
            label="Statut"
            name="status"
            value={formData.status}
            onChange={handleChange}
          >
            <MenuItem value="ACTIF">En service</MenuItem>
            <MenuItem value="MAINTENANCE">En maintenance</MenuItem>
            <MenuItem value="HORS_SERVICE">Hors service</MenuItem>
          </TextField>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Annuler</Button>
        <Button onClick={handleSubmit} variant="contained" disabled={!formData.registration_number.trim()}>
          {vehicle ? 'Enregistrer' : 'Ajouter'}
        </Button>
      </DialogActions>
    </>
  );
};

export default VehicleForm;
