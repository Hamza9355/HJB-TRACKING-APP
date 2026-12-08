const mongoose = require('mongoose');

const DriverSchema = new mongoose.Schema({
  nom: {
    type: String,
    required: true
  },
  prénom: String,
  email: {
    type: String,
    required: true,
    unique: true
  },
  téléphone: String,
  numéro_permis: {
    type: String,
    required: true,
    unique: true
  },
  catégories_permis: [String], // C, CE, etc
  date_expiration_permis: Date,
  date_naissance: Date,
  adresse: String,
  ville: String,
  code_postal: String,
  pays: String,
  avatar: String,
  statut: {
    type: String,
    enum: ['actif', 'inactif', 'suspendu', 'formation'],
    default: 'actif'
  },
  date_embauche: Date,
  expérience_années: Number,
  salaire: Number,
  type_contrat: {
    type: String,
    enum: ['CDI', 'CDD', 'indépendant']
  },
  heure_repos_requise: {
    type: Number,
    default: 11
  },
  heure_conduite_max_jour: {
    type: Number,
    default: 9
  },
  score_sécurité: {
    type: Number,
    default: 100,
    min: 0,
    max: 100
  },
  infractions: [{
    type: {
      type: String,
      enum: ['excès_vitesse', 'freinage_brusque', 'accélération_brutale', 'sécurité', 'autre']
    },
    date: Date,
    sévérité: {
      type: String,
      enum: ['mineure', 'majeure', 'critique']
    },
    description: String
  }],
  formations: [{
    nom: String,
    date: Date,
    type: String,
    certificat_url: String
  }],
  heures_travaillées_semaine: {
    type: Number,
    default: 0
  },
  heures_repos_semaine: {
    type: Number,
    default: 0
  },
  note_client: {
    type: Number,
    min: 0,
    max: 5
  },
  avis_client: String,
  documents: [{
    type: String, // "permis", "assurance", "médical"
    url: String,
    date_expiration: Date,
    statut: {
      type: String,
      enum: ['valide', 'expiré', 'à_renouveler']
    }
  }],
  véhicules_assignés: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vehicle'
  }],
  créé_à: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Driver', DriverSchema);
