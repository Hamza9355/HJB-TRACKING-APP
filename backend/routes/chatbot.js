const express = require('express');
const router = express.Router();
const axios = require('axios');

// Configuration IA gratuite - HuggingFace Inference
const HF_API_KEY = process.env.HUGGINGFACE_API_KEY || 'hf_default_key_free';
const HF_API_URL = 'https://api-inference.huggingface.co/models/mistral-community/Mistral-7B-Instruct-v0.1/v1/chat/completions';

// Fallback: Ollama local
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434/api/generate';

// Données de contexte pour le chatbot
const botContext = {
  name: 'SFED-TRAKING Assistant',
  company: 'SFED-TRAKING',
  services: ['Suivi icCar', 'Gestion des voitures', 'Alertes', 'Maintenance', 'Rapports'],
  capabilities: [
    'Consulter les fonctions de suivi icCar',
    'Comprendre les alertes de vitesse et de flotte',
    'Préparer un plan d’entretien',
    'Conseiller sur les rapports et la maintenance',
  ],
};

// Messages pré-programmés avec IA
const knowledgeBase = {
  'bonjour|salut|hi': {
    responses: [
      'Bonjour! 👋 Je suis l’assistant SFED-TRAKING pour le suivi de votre flotte.',
      'Bienvenue! Comment puis-je vous aider?',
      'Salut! Que puis-je faire pour vous?',
    ],
  },
  'aide|help|?': {
    responses: [
      'Je peux vous aider avec:\n• Suivi de la flotte en temps réel\n• Gestion des voitures de service\n• Génération de rapports\n• Analyse des alertes\n• Suivi de la maintenance',
    ],
  },
  'rapport|report|statistique': {
    responses: [
      'Je peux générer des rapports sur:\n• Performances journalières\n• Statistiques mensuelles\n• Alertes détectées\n• Utilisation des véhicules',
    ],
  },
  'vehicule|voiture|flotte|immatriculation': {
    responses: [
      'Gestion des voitures de service:\n• Consulter les données icCar\n• Vérifier le statut et le kilométrage\n• Planifier la maintenance',
    ],
  },
  'carburant|consommation|fuel': {
    responses: [
      'Les données de carburant dépendent des capteurs transmis par icCar. Si les valeurs sont absentes, vérifiez la configuration du boîtier et de l’export avant de conclure à une anomalie.',
    ],
  },
  'alerte|alert|warning': {
    responses: [
      'Les alertes de flotte peuvent signaler un excès de vitesse ou un besoin de maintenance. Consultez la page Alertes pour les traiter et vérifier les valeurs source.',
    ],
  },
  'merci|thanks': {
    responses: [
      'De rien! 😊',
      'Heureux de vous aider!',
      'C\'est un plaisir!',
    ],
  },
};

// Fonction pour calculer la similarité
const calculateSimilarity = (text, keyword) => {
  const textLower = text.toLowerCase();
  const keywordLower = keyword.toLowerCase();

  if (textLower.includes(keywordLower)) return 1;

  // Similarité Levenshtein simplifiée
  let matches = 0;
  for (let char of keywordLower) {
    if (textLower.includes(char)) matches++;
  }
  return matches / keywordLower.length;
};

// Trouver la meilleure réponse
const findBestMatch = (userMessage) => {
  let bestMatch = null;
  let bestScore = 0;

  for (const [keywords, data] of Object.entries(knowledgeBase)) {
    const keywordList = keywords.split('|');

    for (const keyword of keywordList) {
      const score = calculateSimilarity(userMessage, keyword);
      if (score > bestScore) {
        bestScore = score;
        bestMatch = data;
      }
    }
  }

  return bestMatch && bestScore > 0.3 ? bestMatch : null;
};

// Appeler l'IA gratuite (HuggingFace ou Ollama) - avec timeout court
const callAIModel = async (userMessage, context = {}) => {
  try {
    // Essayer HuggingFace d'abord (gratuit avec limite) - timeout court
    if (HF_API_KEY && HF_API_KEY !== 'hf_default_key_free') {
      try {
        const response = await axios.post(HF_API_URL, {
          messages: [
            {
              role: 'system',
              content: 'Tu es SFED-TRAKING Assistant, un assistant IA spécialisé dans le suivi des voitures de service. Réponds en français avec des conseils pratiques sur la flotte, les alertes et la maintenance.'
            },
            {
              role: 'user',
              content: userMessage
            }
          ],
          max_tokens: 256,
          temperature: 0.7
        }, {
          headers: {
            'Authorization': `Bearer ${HF_API_KEY}`,
            'Content-Type': 'application/json'
          },
          timeout: 5000  // 5 secondes max
        });

        const content = response.data?.choices?.[0]?.message?.content;
        if (content) return content;
      } catch (hfError) {
        console.log('HF API indisponible, essai Ollama...');
      }
    }

    // Fallback: Ollama local - timeout court
    try {
      const response = await axios.post(OLLAMA_URL, {
        model: 'mistral',
        prompt: `Tu es l’assistant SFED-TRAKING. Réponds brièvement en français.\nQuestion: ${userMessage}\nRéponse:`,
        stream: false,
        temperature: 0.7,
      }, {
        timeout: 5000  // 5 secondes max
      });

      return response.data?.response || null;
    } catch (ollamaError) {
      console.log('Ollama indisponible');
      return null;
    }
  } catch (error) {
    console.error('Erreur IA:', error.message);
    return null;
  }
};

// Générer une réponse IA
const generateAIResponse = (userMessage, context = {}) => {
  const msg = userMessage.toLowerCase();
  const match = findBestMatch(userMessage);

  if (match) {
    const response = match.responses[Math.floor(Math.random() * match.responses.length)];
    return response;
  }

  // Réponses intelligentes basées sur le contenu
  if (msg.includes('bonjour') || msg.includes('salut') || msg.includes('hello')) {
    return 'Bonjour! 👋 Je suis l’assistant SFED-TRAKING. Comment puis-je vous aider avec votre flotte de voitures?';
  }
  if (msg.includes('aide') || msg.includes('help') || msg.includes('?')) {
    return 'Je peux vous aider avec:\n• Suivi icCar en temps réel\n• Alertes de vitesse et anomalies\n• Maintenance des voitures de service\n• Rapports de flotte\n\nQue souhaitez-vous faire?';
  }
  if (msg.includes('optimisation') || msg.includes('recommandation')) {
    return 'Pour optimiser votre flotte:\n1. Réduire les trajets à vide\n2. Planifier la maintenance préventive\n3. Équilibrer les charges\n4. Analyser les performances\n\nVoulez-vous plus de détails sur un point?';
  }
  if (msg.includes('véhicule') || msg.includes('voiture') || msg.includes('flotte')) {
    return 'Dans SFED-TRAKING, vous pouvez suivre les voitures de service, consulter la position et la télémétrie icCar, gérer l’entretien et traiter les alertes.';
  }

  // Réponse générique par défaut
  const responses = [
    `Je comprends votre question sur: "${userMessage}". 📌 Pouvez-vous me donner plus de détails?`,
    `Bonne question! À propos de "${userMessage}", j'ai besoin de clarifications. Comment puis-je vous aider?`,
    `Intéressant! Vous parlez de "${userMessage}". 🤔 Avez-vous d'autres questions?`,
  ];

  return responses[Math.floor(Math.random() * responses.length)];
};

// Analyser les données pour les insights
const generateInsights = (data = {}) => {
  const insights = [];

  if (Number.isFinite(data.totalVehicles)) {
    insights.push(`🚘 ${data.totalVehicles} voiture(s) enregistrée(s)`);
  }

  if (Number.isFinite(data.trackedVehicles)) {
    insights.push(`📍 ${data.trackedVehicles} voiture(s) synchronisée(s) récemment`);
  }

  if (data.alertsToday) {
    insights.push(`⚠️ ${data.alertsToday} alertes détectées aujourd'hui`);
  }

  return insights.length > 0
    ? insights.join('\n')
    : 'Système fonctionnant normalement ✅';
};

// POST: Envoyer un message au chatbot avec IA
router.post('/chat', async (req, res) => {
  try {
    const { message, context = {} } = req.body;

    if (!message || message.trim().length === 0) {
      return res.status(400).json({ error: 'Message vide' });
    }

    // Essayer l'IA avec timeout très court (2 sec max)
    let aiResponse = null;
    try {
      aiResponse = await Promise.race([
        callAIModel(message, context),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('IA timeout')), 2000)
        )
      ]);
    } catch (error) {
      console.log('IA non disponible, utilisation base de connaissances');
    }

    // Fallback sur la base de connaissances
    const response = aiResponse || generateAIResponse(message, context);

    // Ajouter les insights si disponibles
    const metadata = {
      timestamp: new Date(),
      intent: message.toLowerCase(),
      confidence: aiResponse ? 0.95 : 0.85,
      aiGenerated: !!aiResponse,
    };

    res.json({
      message: response,
      metadata,
      timestamp: new Date(),
    });
  } catch (error) {
    console.error('Erreur chatbot:', error);
    res.status(500).json({ error: 'Erreur lors du traitement', message: 'Désolé, une erreur est survenue.' });
  }
});

// POST: Générer des optimisations avec IA
router.post('/optimize', async (req, res) => {
  try {
    const { vehicleData = {}, fleetData = {} } = req.body;

    // Construire le prompt pour l'IA
    const optimizationPrompt = `
    Tu es un expert en optimisation logistique et gestion de flotte.

    Données véhicule:
    - Nombre de véhicules actifs: ${vehicleData.activeCount || 0}
    - Voitures actives: ${vehicleData.activeCount || 0}
    - Voitures synchronisées: ${vehicleData.trackedCount || 0}

    Données flotte:
    - Alertes ouvertes: ${fleetData.openAlerts || 0}
    - Alertes vitesse: ${fleetData.speedAlerts || 0}
    - Maintenances à planifier: ${fleetData.upcomingMaintenance || 0}

    Génère 3 à 5 recommandations prudentes. N’invente pas de mesures absentes.`;

    const modelSuggestions = await callAIModel(optimizationPrompt);
    let aiSuggestions = modelSuggestions;

    // Suggestions par défaut si IA indisponible
    if (!aiSuggestions) {
      aiSuggestions = `
      📈 Recommandations d'optimisation:

      1. 🛣️ Comparer les trajets réels aux itinéraires prévus
      2. ⚙️ Planifier les entretiens à partir du kilométrage et de l’historique
      3. ⛽ Vérifier la disponibilité des mesures de carburant avant toute analyse
      4. 🚦 Contrôler les alertes de vitesse et adapter les seuils à la flotte`;
    }

    res.json({
      suggestions: aiSuggestions,
      generatedAt: new Date(),
      aiPowered: Boolean(modelSuggestions),
    });
  } catch (error) {
    console.error('Erreur optimisation:', error);
    res.status(500).json({ error: 'Erreur lors de l\'analyse' });
  }
});

// POST: Générer des insights
router.post('/insights', async (req, res) => {
  try {
    const { data = {} } = req.body;
    const insights = generateInsights(data);

    res.json({
      insights,
      timestamp: new Date(),
      suggestions: [
        'Optimiser les itinéraires de livraison',
        'Planifier la maintenance préventive',
        'Analyser les pics d\'activité',
      ],
    });
  } catch (error) {
    res.status(500).json({ error: 'Erreur lors de la génération des insights' });
  }
});

// GET: Information sur le chatbot
router.get('/info', (req, res) => {
  res.json({
    assistant: botContext.name,
    company: botContext.company,
    services: botContext.services,
    capabilities: botContext.capabilities,
    status: 'En ligne et prêt à aider',
  });
});

module.exports = router;
