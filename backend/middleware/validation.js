const { body, validationResult } = require('express-validator');

// Middleware pour gérer les erreurs de validation
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'Validation échouée',
      details: errors.array().map(err => ({
        field: err.param,
        message: err.msg
      }))
    });
  }
  next();
};

// Validations pour les routes
const validate = {
  // Authentification
  register: [
    body('firstName')
      .trim()
      .notEmpty()
      .withMessage('Le prénom est requis')
      .isLength({ min: 2 })
      .withMessage('Le prénom doit avoir au moins 2 caractères'),

    body('lastName')
      .trim()
      .notEmpty()
      .withMessage('Le nom est requis')
      .isLength({ min: 2 })
      .withMessage('Le nom doit avoir au moins 2 caractères'),

    body('email')
      .trim()
      .isEmail()
      .withMessage('Email invalide')
      .normalizeEmail(),

    body('phone')
      .trim()
      .notEmpty()
      .withMessage('Le numéro de téléphone est requis')
      .matches(/^[+]?[\d\s-()]{9,15}$/)
      .withMessage('Numéro de téléphone invalide'),

    body('password')
      .isLength({ min: 6 })
      .withMessage('Le mot de passe doit avoir au moins 6 caractères')
      .matches(/[A-Z]/)
      .withMessage('Le mot de passe doit contenir au moins une majuscule')
      .matches(/[0-9]/)
      .withMessage('Le mot de passe doit contenir au moins un chiffre'),

    body('confirmPassword')
      .custom((value, { req }) => value === req.body.password)
      .withMessage('Les mots de passe ne correspondent pas'),

    handleValidationErrors
  ],

  login: [
    body('email')
      .trim()
      .isEmail()
      .withMessage('Email invalide'),

    body('password')
      .notEmpty()
      .withMessage('Le mot de passe est requis'),

    handleValidationErrors
  ],

  // Véhicules
  createVehicle: [
    body('registration_number')
      .trim()
      .notEmpty()
      .withMessage('Le numéro d\'immatriculation est requis')
      .isLength({ min: 3 })
      .withMessage('Le numéro d\'immatriculation doit avoir au moins 3 caractères'),

    body('type')
      .isIn(['VOITURE_SERVICE'])
      .withMessage('Type de véhicule invalide'),

    body('model')
      .trim()
      .notEmpty()
      .withMessage('Le modèle est requis'),

    body('wheels')
      .isInt({ min: 4, max: 18 })
      .withMessage('Nombre de roues invalide'),

    body('capacity')
      .isInt({ min: 0 })
      .withMessage('Capacité invalide'),

    handleValidationErrors
  ],

  // Sessions
  createSession: [
    body('excavator_id')
      .notEmpty()
      .withMessage('L\'ID de la pelleteuse est requis')
      .isMongoId()
      .withMessage('ID de pelleteuse invalide'),

    body('truck_id')
      .notEmpty()
      .withMessage('L\'ID du camion est requis')
      .isMongoId()
      .withMessage('ID de camion invalide'),

    body('operator_name')
      .trim()
      .optional()
      .isLength({ min: 2 })
      .withMessage('Le nom de l\'opérateur doit avoir au moins 2 caractères'),

    handleValidationErrors
  ],

  addCycle: [
    body('bucket_weight')
      .isFloat({ min: 0 })
      .withMessage('Le poids du godet doit être positif'),

    body('travel_distance')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('La distance doit être positive'),

    body('material_type')
      .trim()
      .optional()
      .isLength({ min: 2 })
      .withMessage('Le type de matériau doit avoir au moins 2 caractères'),

    handleValidationErrors
  ],

  recordDeparture: [
    body('total_weight_truck_start')
      .isFloat({ min: 0 })
      .withMessage('Le poids du camion doit être positif'),

    handleValidationErrors
  ],

  recordArrival: [
    body('total_weight_truck_arrival')
      .isFloat({ min: 0 })
      .withMessage('Le poids du camion doit être positif'),

    handleValidationErrors
  ],

  // Maintenance
  createMaintenance: [
    body('vehicle_id')
      .notEmpty()
      .withMessage('L\'ID du véhicule est requis')
      .isMongoId()
      .withMessage('ID de véhicule invalide'),

    body('type')
      .trim()
      .notEmpty()
      .withMessage('Le type de maintenance est requis'),

    body('description')
      .trim()
      .notEmpty()
      .withMessage('La description est requise')
      .isLength({ min: 10 })
      .withMessage('La description doit avoir au moins 10 caractères'),

    body('cost')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Le coût doit être positif'),

    handleValidationErrors
  ]
};

module.exports = { validate, handleValidationErrors };
