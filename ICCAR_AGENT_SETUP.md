# Connecteur icCar en lecture seule

Le collecteur local ouvre icCar dans un navigateur Chromium persistant, récupère le CSV de la liste des objets et envoie les mesures à l’API HJB. Il ne stocke pas le mot de passe et n’exécute aucune commande sur les véhicules. La première connexion, ainsi que toute reconnexion après expiration de session, est effectuée manuellement dans la fenêtre du navigateur. Cette session persistante appartient au collecteur local : elle n’est pas le cookie du compte TrackInova et ne peut pas être fusionnée avec lui sans SSO/API officielle icCar.

Après chaque synchronisation, le backend diffuse les changements vers le web via Socket.IO. La page « Temps réel » affiche aussi l’état du collecteur, l’âge de la dernière synchronisation et les enregistrements icCar non associés.

## Données collectées

Le CSV doit inclure les colonnes Nom, Statut, Dernière connexion, Position, Vitesse, Pourcentage, Quantité, Prix, Distance, Odomètre et Moteur. Les paramètres d’export icCar ont été configurés pour inclure ces champs.

Les données sont associées aux véhicules déjà enregistrés dans HJB lorsque leur immatriculation apparaît sans ambiguïté dans le nom icCar. Lorsqu’aucune fiche ne correspond, le backend crée une voiture de service portant le nom icCar et y rattache la télémétrie. Les noms pouvant correspondre à plusieurs immatriculations restent ignorés et sont signalés comme ambigus afin d’éviter une association erronée.

La valeur de carburant est vide dans les données actuellement renvoyées par icCar. HJB l’affiche comme indisponible et ne génère pas d’alerte de consommation à partir d’une valeur absente. Il faudra qu’icCar fournisse la mesure de carburant pour activer cette analyse.

## Installation locale

Node.js 20 ou plus récent est nécessaire.

1. Depuis la racine du dépôt, installe les dépendances puis le navigateur :

   ```powershell
   Set-Location .\backend
   npm install
   npx playwright install chromium
   ```

2. Crée un jeton aléatoire, puis configure la même valeur sur le backend distant et sur le poste qui exécute le collecteur :

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

3. Configure le backend distant avec le jeton et le délai avant de déclarer les données périmées :

   ```dotenv
   ICCAR_SYNC_TOKEN=le_jeton_genere
   ICCAR_MAX_SPEED_KMH=100
   ICCAR_MAX_TELEMETRY_AGE_MINUTES=15
   ICCAR_SYNC_STALE_SECONDS=15
   ```

   Le seuil `100` km/h est la valeur initiale par voiture (réglable depuis **Carte → voiture → Règles d’alerte**). Les alertes de vitesse ignorent les mesures de plus de 15 minutes. Ne place pas le jeton dans le dépôt Git ni dans la configuration publique du frontend.

4. Sur le poste local du collecteur, configure son fichier `.env` :

   ```dotenv
   ICCAR_SYNC_TOKEN=le_meme_jeton_genere
   HJB_TRACKING_API_URL=https://URL-DU-BACKEND/api
   ICCAR_SYNC_INTERVAL_SECONDS=1
   ```

   Une lecture chaque seconde représente une requête par seconde vers l’export icCar. icCar peut limiter ou bloquer cette cadence, et elle ne peut pas accélérer la fréquence à laquelle ses boîtiers publient de nouvelles mesures. En cas d’échec, le collecteur applique un délai progressif jusqu’à 60 secondes. Vérifie les conditions et limites icCar avant de laisser ce réglage actif.

    Si aucune ligne icCar ne correspond à une voiture déjà enregistrée, le collecteur espace automatiquement ses vérifications à 30 secondes pour éviter les requêtes inutiles.

5. Configure l’URL API publique dans l’environnement de build du frontend avec `REACT_APP_API_URL=https://URL-DU-BACKEND/api`. L’URL Socket.IO utilise automatiquement l’origine de cette API; `REACT_APP_WS_URL` peut la remplacer si le WebSocket est hébergé séparément. Utilise HTTPS en production.

6. Dans un terminal PowerShell, depuis la racine du dépôt, démarre le collecteur :

   ```powershell
   Set-Location .\backend
   npm run iccar:agent
   ```

   Connecte-toi une fois dans la fenêtre icCar qui s’ouvre. Le collecteur réutilise le profil sous `%USERPROFILE%\.hjb-tracking\iccar-profile`. Garde le PC et le processus actifs; le frontend affiche « Session icCar active » lorsque le backend reçoit des synchronisations récentes.

## Démo hébergée et courriels

- Le Blueprint Render se trouve à la racine dans `render.yaml`; le site Vercel
  utilise `frontend/vercel.json`. Les URL de ces services doivent être copiées
  dans `FRONTEND_URL`, `ALLOWED_ORIGINS` et `REACT_APP_API_URL`.
- Sur Render, configure `MONGODB_URI`, `JWT_SECRET` et `ICCAR_SYNC_TOKEN` comme
  secrets. Génère `JWT_SECRET` et `ICCAR_SYNC_TOKEN` localement; ne les place ni
  dans Git ni dans le frontend. Le jeton icCar doit aussi être présent dans le
  `.env` local du collecteur.
- Pour recevoir les alertes, configure le SMTP de l’expéditeur dans Render avec
  `SMTP_USER` et `SMTP_PASS` (mot de passe d’application Gmail, jamais le mot
  de passe habituel). Le Blueprint utilise `smtp.gmail.com`, port 587, et le
  destinataire de cette démo est `commercial@sfed.ma`.
  Les nouvelles alertes restent en file dans MongoDB et sont retentées par le
  backend toutes les 30 secondes jusqu’à leur envoi.
- L’offre gratuite Render n’est pas une garantie H24 : elle met en veille
  l’instance après 15 minutes sans trafic et peut connaître des interruptions.
  Le collecteur doit rester lancé sur le PC et en ligne pour transmettre les
  mesures; s’il s’arrête, icCar n’est plus interrogé. La cadence configurée ne
  garantit pas une nouvelle position du boîtier chaque seconde.

## Limites

- Le collecteur lit l’export CSV actuel : il ne récupère pas l’historique antérieur déjà conservé dans icCar.
- « À la seconde » désigne la cadence de lecture configurée et l’actualisation de l’interface; cela ne garantit pas qu’icCar ou les boîtiers fournissent de nouvelles mesures chaque seconde.
- Les noms icCar non associés à une immatriculation existante créent une fiche de voiture de service. Les associations ambiguës restent ignorées et remontées dans le résultat de synchronisation.
- La limite de vitesse est configurable par voiture (100 km/h par défaut). Le délai moteur au ralenti est de 10 minutes et l’alerte de connexion icCar se déclenche après 5 minutes sans nouvelle connexion; ces deux seuils sont réglables dans **Carte → voiture → Règles d’alerte**. Les alertes de connexion sont vérifiées par le backend toutes les 30 secondes.
- Les alertes d’utilisation hors horaires sont désactivées jusqu’à ce que des jours et une plage horaire soient enregistrés pour la voiture. Les heures sont interprétées dans le fuseau `Africa/Casablanca`. Les mesures historisées sont disponibles via `GET /api/iccar/telemetry` pour les utilisateurs authentifiés.
- Les alertes de consommation nécessitent des mesures de carburant non vides et une référence de consommation fiable ; elles ne sont pas activées tant que ces données ne sont pas fournies.

## Rapports par voiture et périmètres

- Dans **Carte**, sélectionne une voiture, puis **Définir un périmètre**. Clique sur la carte pour choisir le centre, donne un nom au lieu et indique le rayon autorisé. Enregistre uniquement un emplacement réel de l’entreprise.
- Une alerte de sortie est créée quand la distance à vol d’oiseau dépasse le rayon autorisé de plus de 10 km. Une seule alerte est créée par sortie; elle est résolue et réarmée quand la voiture revient dans la zone autorisée. Une position icCar absente ou âgée de plus de 15 minutes ne déclenche pas de décision.
- Pour configurer la vitesse, le ralenti, la perte de connexion et les heures, sélectionne la voiture sur **Carte → Règles d’alerte**. Laisse les jours vides si aucun horaire autorisé n’a encore été défini.
- Dans **Maintenance**, saisis la date et/ou le kilométrage de la prochaine échéance. Une alerte est créée quand l’une de ces échéances est atteinte. Le kilométrage courant vient d’icCar.
- **Inspections** permet d’enregistrer le conducteur, l’état des pneus/freins, le carburant et les problèmes constatés avant départ. **Trajets** permet d’affecter une voiture et un conducteur, puis de démarrer ou terminer le trajet.
- Dans **Rapports**, choisis une période pour un rapport par voiture, ou génère le CSV mensuel de la flotte. Les rapports comprennent les mesures icCar disponibles, les alertes, les ravitaillements saisis et les interventions de maintenance.
- Les données de trajet restent limitées à l’historique collecté localement; les mesures absentes d’icCar et les périodes antérieures au démarrage du collecteur n’apparaissent pas dans le rapport. Le CSV signale les extractions de télémétrie dépassant 10 000 observations.
- Les périmètres sont stockés avec la fiche véhicule et ne sont pas envoyés à un service de géocodage externe. Veille à informer les conducteurs concernés et à respecter les règles applicables au suivi des véhicules de l’entreprise.
