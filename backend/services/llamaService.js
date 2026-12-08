const axios = require('axios');

/**
 * Service d'intégration Llama pour génération de rapports et chat
 * Utilise Ollama (localement) ou API Llama distante
 */

class LlamaService {
  constructor() {
    this.baseURL = process.env.LLAMA_API_URL || 'http://localhost:11434/api';
    this.model = process.env.LLAMA_MODEL || 'llama2';
  }

  /**
   * Générer un rapport intelligent basé sur les données de session
   */
  async generateSessionReport(sessionData) {
    try {
      const prompt = this.buildSessionReportPrompt(sessionData);
      const response = await this.queryLlama(prompt);

      return {
        success: true,
        report: response,
        generatedAt: new Date()
      };
    } catch (error) {
      console.error('Erreur génération rapport:', error.message);
      return {
        success: false,
        error: error.message,
        fallbackReport: this.generateFallbackReport(sessionData)
      };
    }
  }

  /**
   * Générer un rapport de maintenance préventive
   */
  async generateMaintenanceReport(vehicleData, maintenanceHistory) {
    try {
      const prompt = this.buildMaintenancePrompt(vehicleData, maintenanceHistory);
      const response = await this.queryLlama(prompt);

      return {
        success: true,
        report: response,
        recommendations: this.extractRecommendations(response)
      };
    } catch (error) {
      console.error('Erreur rapport maintenance:', error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Chat intelligent pour support opérationnel
   */
  async chat(userMessage, context = {}) {
    try {
      const systemPrompt = `Tu es un assistant expert en gestion d'une flotte de voitures de service.
Tu aides avec des questions sur:
- Maintenance et réparations
- Suivi de position et optimisation des trajets
- Consommation de carburant
- Alertes de vitesse et sécurité routière
- Analyse de performances

N’invente pas de valeurs télémétriques, de seuils ou de mesures absentes. Sois concis, pratique et réponds en français.`;

      const contextStr = Object.entries(context)
        .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
        .join('\n');

      const fullPrompt = contextStr
        ? `Contexte:\n${contextStr}\n\nQuestion: ${userMessage}`
        : userMessage;

      const response = await this.queryLlama(fullPrompt, systemPrompt);

      return {
        success: true,
        response,
        timestamp: new Date()
      };
    } catch (error) {
      console.error('Erreur chat:', error.message);
      return {
        success: false,
        response: 'Désolé, je n\'ai pas pu traiter votre demande. Veuillez réessayer.',
        error: error.message
      };
    }
  }

  /**
   * Analyser données pour optimisation
   */
  async analyzeForOptimization(analysisData) {
    try {
      const prompt = this.buildOptimizationPrompt(analysisData);
      const response = await this.queryLlama(prompt);

      return {
        success: true,
        analysis: response,
        insights: this.extractInsights(response)
      };
    } catch (error) {
      console.error('Erreur analyse:', error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Query Llama via Ollama API
   */
  async queryLlama(prompt, systemPrompt = '') {
    try {
      const payload = {
        model: this.model,
        prompt: systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt,
        stream: false,
        temperature: 0.7
      };

      const response = await axios.post(`${this.baseURL}/generate`, payload, {
        timeout: 60000
      });

      return response.data.response || '';
    } catch (error) {
      // Fallback: essayer avec un service distant si disponible
      if (process.env.LLAMA_REMOTE_URL) {
        return await this.queryRemoteLlama(prompt, systemPrompt);
      }
      throw error;
    }
  }

  /**
   * Query Llama distant (API)
   */
  async queryRemoteLlama(prompt, systemPrompt = '') {
    const response = await axios.post(process.env.LLAMA_REMOTE_URL, {
      model: this.model,
      messages: [
        { role: 'system', content: systemPrompt || 'Tu es un assistant expert en gestion de flotte.' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.7
    }, {
      headers: {
        'Authorization': `Bearer ${process.env.LLAMA_API_KEY}`
      }
    });

    return response.data.choices[0].message.content;
  }

  // ========== Builders de prompts ==========

  buildSessionReportPrompt(sessionData) {
    return `Analyse cette session de chargement et génère un rapport court et actionnable:

Données de session:
- Pelleteuse: ${sessionData.excavator?.registration_number || 'N/A'}
- Camion: ${sessionData.truck?.registration_number || 'N/A'}
- Poids excavateur: ${sessionData.total_weight_excavator} kg
- Poids camion départ: ${sessionData.total_weight_truck_start} kg
- Poids camion arrivée: ${sessionData.total_weight_truck_arrival} kg
- Écart chargement: ${sessionData.weight_gap_loading} kg
- Écart transit: ${sessionData.weight_gap_transit} kg
- État alerte: ${sessionData.alert_status}
- Durée: ${sessionData.duration || 'N/A'} minutes

Fournis un rapport incluant:
1. Résumé de la session
2. Anomalies détectées
3. Recommandations d'amélioration`;
  }

  buildMaintenancePrompt(vehicleData, history) {
    return `Analyse l'historique de maintenance et recommande un plan:

Véhicule: ${vehicleData.registration_number}
Type: ${vehicleData.type}
Modèle: ${vehicleData.model}
Kilométrage: ${vehicleData.mileage || 'N/A'} km

Historique récent (30 derniers jours):
${history.map(m => `- ${m.type}: ${m.description || 'N/A'} (${new Date(m.date).toLocaleDateString()})`).join('\n')}

Fournis:
1. État général du véhicule
2. Maintenance prioritaire requise
3. Plan de maintenance préventive (3 mois)
4. Coût estimé d'exploitation`;
  }

  buildOptimizationPrompt(data) {
    return `Analyse ces données d'exploitation et suggère optimisations:

Données sur 30 jours:
- Sessions totales: ${data.totalSessions}
- Poids total transporté: ${data.totalWeight} kg
- Pertes détectées: ${data.weightLosses} kg
- Efficacité: ${data.efficiency}%
- Alertes: ${data.alertCount}
- Consommation carburant moyenne: ${data.fuelConsumption} L/100km

Fournis:
1. Analyse des inefficacités principales
2. Potentiel d'économies (€)
3. Actions prioritaires (top 3)
4. Estimation ROI des amélioration`;
  }

  // ========== Parsers ==========

  extractRecommendations(text) {
    const lines = text.split('\n');
    return lines
      .filter(line => line.match(/^[-•*]/))
      .map(line => line.replace(/^[-•*]\s*/, '').trim())
      .filter(line => line.length > 0);
  }

  extractInsights(text) {
    // Extraire les chiffres et insights clés
    const patterns = {
      savings: /économ\w+\s+(\d+(?:\.\d+)?)\s*€/i,
      roi: /ROI[:\s]*(\d+)%/i,
      impact: /impact[:\s]*([^\.]+)/i
    };

    const insights = {};
    Object.entries(patterns).forEach(([key, pattern]) => {
      const match = text.match(pattern);
      if (match) insights[key] = match[1];
    });

    return insights;
  }

  // ========== Fallback sans Llama ==========

  generateFallbackReport(sessionData) {
    let status = 'Session normale';
    let recommendations = [];

    if (sessionData.alert_status === 'WARNING_LOAD') {
      status = '⚠️ Anomalie détectée au chargement';
      recommendations.push('Vérifier le poids de la pelleteuse');
      recommendations.push('Contrôler l\'étalonnage de la balance');
    }

    if (sessionData.alert_status === 'WARNING_THEFT') {
      status = '🚨 Alerte vol/perte en transit';
      recommendations.push('Enquête immédiate requise');
      recommendations.push('Vérifier l\'intégrité du camion');
    }

    if (sessionData.weight_gap_transit > 100) {
      recommendations.push('Perte importante en transit identifiée');
    }

    return {
      status,
      summary: `Session ${sessionData._id}: ${status}`,
      recommendations,
      duration: sessionData.end_time
        ? `${Math.round((sessionData.end_time - sessionData.start_time) / 60000)} minutes`
        : 'En cours'
    };
  }
}

module.exports = new LlamaService();
