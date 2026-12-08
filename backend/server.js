require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const http = require('http');
const socketIo = require('socket.io');
const jwt = require('jsonwebtoken');

// Routes
const vehicleRoutes = require('./routes/vehicles');
const dashboardRoutes = require('./routes/dashboard');
const authRoutes = require('./routes/auth');
const chatbotRoutes = require('./routes/chatbot');
const maintenanceRoutes = require('./routes/maintenance');
const alertsRoutes = require('./routes/alerts');
const driversRoutes = require('./routes/drivers');
const routesRoutes = require('./routes/routes');
const llamaRoutes = require('./routes/llama');
const adminRoutes = require('./routes/admin');
const iccarRoutes = require('./routes/iccar');
const fuelRoutes = require('./routes/fuel');
const reportsRoutes = require('./routes/reports');
const { evaluateFleetMonitoring } = require('./services/vehicleMonitoring');
const {
  getConfigurationError: getEmailConfigurationError,
  sendPendingAlertEmails
} = require('./services/emailNotifications');
const requireUserToken = require('./middleware/requireUserToken');

if (process.env.NODE_ENV === 'production') {
  const missingEnvironment = [
    'MONGODB_URI',
    'JWT_SECRET',
    'ICCAR_SYNC_TOKEN',
    'REGISTRATION_INVITE_CODE',
    'FRONTEND_URL',
    'ALLOWED_ORIGINS'
  ]
    .filter((name) => !process.env[name]);
  if (missingEnvironment.length > 0) {
    throw new Error(`Variables d’environnement obligatoires absentes : ${missingEnvironment.join(', ')}`);
  }
  if (
    process.env.JWT_SECRET.length < 32 ||
    process.env.ICCAR_SYNC_TOKEN.length < 32 ||
    process.env.REGISTRATION_INVITE_CODE.length < 32
  ) {
    throw new Error('JWT_SECRET, ICCAR_SYNC_TOKEN et REGISTRATION_INVITE_CODE doivent contenir au moins 32 caractères en production');
  }
  const emailConfigurationError = getEmailConfigurationError();
  if (emailConfigurationError) {
    throw new Error(`Configuration courriel de production invalide : ${emailConfigurationError}`);
  }
}

const app = express();
const server = http.createServer(app);
let monitoringTimer;

const startFleetMonitoring = () => {
  let monitoringInProgress = false;
  const evaluate = async () => {
    if (monitoringInProgress) return;
    monitoringInProgress = true;
    try {
      await evaluateFleetMonitoring(io);
    } catch (error) {
      console.error('Erreur lors de l’évaluation des alertes de flotte:', error.message);
    }
    try {
      await sendPendingAlertEmails();
    } catch (error) {
      console.error('Erreur lors de l’envoi des alertes par courriel:', error.message);
    }
    monitoringInProgress = false;
  };
  evaluate();
  monitoringTimer = setInterval(evaluate, 30 * 1000);
  monitoringTimer.unref();
};

// Configuration CORS Dynamique
const ALLOWED_ORIGINS = [
  'http://localhost:3000',        // Frontend local
  'http://localhost:8081',        // React Native Expo
  'http://localhost:19000',       // Expo Metro
  process.env.FRONTEND_URL || 'http://localhost:3000',
  // Ajouter d'autres environnements selon les besoins
  ...(process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean)
    : [])
];

// Socket.io configuration
const io = socketIo(server, {
  cors: {
    origin: function (origin, callback) {
      if (!origin || ALLOWED_ORIGINS.includes(origin)) {
        callback(null, true);
      } else {
        console.warn(`⚠️ CORS bloqué: ${origin}`);
        callback(new Error('CORS non autorisé'));
      }
    },
    methods: ["GET", "POST"],
    credentials: true
  },
  transports: ['websocket', 'polling']
});

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token || !process.env.JWT_SECRET) {
    return next(new Error('Authentification requise'));
  }
  try {
    jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch (error) {
    return next(new Error('Jeton invalide ou expiré'));
  }
});

// Middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      connectSrc: ["'self'", ...ALLOWED_ORIGINS]
    }
  }
}));

// CORS Configuration
app.use(cors({
  origin: function (origin, callback) {
    if (!origin || ALLOWED_ORIGINS.includes(origin)) {
      callback(null, true);
    } else {
      console.warn(`⚠️ CORS bloqué: ${origin}`);
      callback(new Error('CORS non autorisé'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 200
}));

app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Connect to MongoDB
const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/tracking_db';
mongoose.connect(mongoUri, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => {
  console.log('✅ MongoDB connecté avec succès');
  console.log(`📊 DB: ${mongoUri.split('/').pop().split('?')[0]}`);
  startFleetMonitoring();
})
.catch(err => {
  console.error('❌ Erreur de connexion MongoDB:', err.message);
  process.exit(1);
});

// Socket.io pour les mises à jour en temps réel
io.on('connection', (socket) => {
  console.log('🔌 Nouveau client connecté:', socket.id);

  socket.on('join-session', (sessionId) => {
    socket.join(`session-${sessionId}`);
    console.log(`👤 Client ${socket.id} rejoint la session: ${sessionId}`);
  });

  socket.on('leave-session', (sessionId) => {
    socket.leave(`session-${sessionId}`);
    console.log(`👤 Client ${socket.id} quitté la session: ${sessionId}`);
  });

  socket.on('disconnect', () => {
    console.log('❌ Client déconnecté:', socket.id);
  });

  socket.on('error', (error) => {
    console.error('❌ Erreur Socket.io:', error);
  });
});

// Passer io aux routes
app.use((req, res, next) => {
  req.io = io;
  next();
});

app.use('/api', (req, res, next) => {
  const publicRequests = [
    ['GET', '/health'],
    ['POST', '/auth/test'],
    ['POST', '/auth/register'],
    ['POST', '/auth/verify-email'],
    ['POST', '/auth/verify-phone'],
    ['POST', '/auth/login'],
    ['POST', '/iccar/sync']
  ];
  if (publicRequests.some(([method, path]) => req.method === method && req.path === path)) {
    return next();
  }
  return requireUserToken(req, res, next);
});

// Routes API
app.use('/api/auth', authRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/chatbot', chatbotRoutes);
app.use('/api/maintenance', maintenanceRoutes);
app.use('/api/alerts', alertsRoutes);
app.use('/api/drivers', driversRoutes);
app.use('/api/routes', routesRoutes);
app.use('/api/llama', llamaRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/iccar', iccarRoutes);
app.use('/api/fuel', fuelRoutes);
app.use('/api/reports', reportsRoutes);

// Route de test
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    message: 'Serveur Tracking en ligne',
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
    version: '3.0.0'
  });
});

// Gestion des erreurs 404
app.use((req, res) => {
  res.status(404).json({
    error: 'Route non trouvée',
    path: req.path,
    method: req.method
  });
});

// Gestionnaire d'erreurs global
app.use((err, req, res, next) => {
  console.error('❌ Erreur serveur:', err.message);
  console.error('Stack:', err.stack);

  res.status(err.status || 500).json({
    error: err.message || 'Une erreur est survenue sur le serveur',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n${'='.repeat(50)}`);
  console.log(`🚀 Serveur HJB Tracking v3.0.0 ACTIF`);
  console.log(`${'='.repeat(50)}`);
  console.log(`\n📍 Backend: http://localhost:${PORT}`);
  console.log(`🏥 Santé: http://localhost:${PORT}/api/health`);
  console.log(`🌐 Frontend: ${process.env.FRONTEND_URL || 'http://localhost:3000'}`);
  console.log(`🗄️ Base de données: ${mongoUri.split('/').pop().split('?')[0]}`);
  console.log(`📡 WebSocket: Socket.io activé`);
  console.log(`🛡️ CORS: ${ALLOWED_ORIGINS.length} origines autorisées`);
  console.log(`📝 Env: ${process.env.NODE_ENV || 'development'}`);
  console.log(`\n${'='.repeat(50)}\n`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('\n⚠️ SIGTERM reçu, arrêt gracieux...');
  if (monitoringTimer) clearInterval(monitoringTimer);
  server.close(() => {
    console.log('✅ Serveur arrêté');
    mongoose.connection.close();
    process.exit(0);
  });
});
