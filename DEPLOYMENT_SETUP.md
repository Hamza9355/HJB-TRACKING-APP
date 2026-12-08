# Déploiement de la démo SFED-TRAKING

La configuration utilise un frontend Vercel, une API Render et MongoDB Atlas.
Les comptes Render, Vercel et Atlas doivent être autorisés par leur propriétaire;
aucun secret ne doit être ajouté au dépôt Git ou envoyé dans le chat.

## Préparer les services

1. Créez une base MongoDB Atlas et un utilisateur de base de données. Gardez
   l’URI pour le champ secret `MONGODB_URI` dans Render.
2. Générez localement trois valeurs aléatoires indépendantes d’au moins
   32 caractères pour `JWT_SECRET`, `ICCAR_SYNC_TOKEN` et
   `REGISTRATION_INVITE_CODE`. Ne les ajoutez pas à Git ni au frontend.
3. Le Blueprint configure Gmail SMTP (`smtp.gmail.com`, port 587). Dans Render,
   saisissez `SMTP_USER` et `SMTP_PASS` comme secrets avec un mot de passe
   d’application Google (pas le mot de passe normal du compte). `ALERT_EMAIL_TO`
   est déjà défini à `commercial@sfed.ma`; l’adresse de l’expéditeur est
   `SMTP_USER`. En l’absence de Twilio, la vérification téléphonique est
   désactivée en production; la vérification par email reste active.
4. Importez le dépôt dans Vercel avec `frontend` comme répertoire racine et
   récupérez l’URL publiée. La première compilation peut utiliser l’URL locale
   par défaut de l’API; elle sera remplacée à l’étape 6.
5. Connectez le dépôt GitHub à Render et créez le Blueprint depuis le
   `render.yaml` à la racine. Renseignez les variables `sync: false`, y compris
   `FRONTEND_URL` et `ALLOWED_ORIGINS` avec l’URL Vercel exacte, ainsi que les
   secrets créés plus haut.
6. Dans Vercel, définissez `REACT_APP_API_URL=https://<API-RENDER>/api` et
   redéployez le frontend.
7. Configurez le `.env` du collecteur local avec le même `ICCAR_SYNC_TOKEN` et
   `HJB_TRACKING_API_URL=https://<API-RENDER>/api`, puis démarrez
   `npm run iccar:agent` sur le PC qui possède le profil icCar connecté.

## Limites importantes

- Cette configuration est une démo gratuite, pas un service avec disponibilité
  garantie. Render met en veille son offre web gratuite après 15 minutes sans
  trafic entrant et annonce un démarrage à froid; les pannes ou interruptions
  réseau restent possibles.
- Les synchronisations du collecteur sont du trafic applicatif réel et peuvent
  maintenir l’API utilisée tant que le PC et le collecteur fonctionnent. Si le
  PC s’éteint, si la session icCar expire, si la connexion tombe ou si les
  heures gratuites mensuelles sont épuisées, la collecte s’arrête.
- La base Atlas gratuite est limitée en stockage. Surveillez sa capacité et
  n’y placez que les données nécessaires à la démo.
- Les alertes sont enregistrées dans MongoDB et leur envoi est retenté par le
  backend toutes les 30 secondes. Une configuration SMTP valide est obligatoire
  pour que le backend démarre en production; les erreurs d’envoi sont
  journalisées et retentées.
- Les routes API et Socket.IO qui contiennent les données de flotte exigent une
  authentification. Seuls les endpoints de connexion/inscription, le contrôle
  de santé et l’endpoint de synchronisation protégé par `ICCAR_SYNC_TOKEN` sont
  accessibles sans jeton utilisateur.

Consultez [ICCAR_AGENT_SETUP.md](./ICCAR_AGENT_SETUP.md) pour les variables du
collecteur, les règles de connexion et les étapes locales.
