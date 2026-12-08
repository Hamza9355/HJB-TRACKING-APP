# Déploiement démo SFED-TRAKING

Pour la configuration actuelle et les limites de l’offre gratuite, suivez
[DEPLOYMENT_SETUP.md](./DEPLOYMENT_SETUP.md). Le Blueprint Render est à la
racine (`render.yaml`) et le frontend Vercel utilise `frontend` comme
répertoire racine.

## Variables indispensables

Dans Render, configurez les variables secrètes suivantes sans les ajouter à
Git :

- `MONGODB_URI` : URI de la base MongoDB Atlas.
- `JWT_SECRET`, `ICCAR_SYNC_TOKEN` et `REGISTRATION_INVITE_CODE` : trois valeurs
  aléatoires indépendantes d’au moins 32 caractères. Gardez le jeton icCar aussi
  dans le `.env` du collecteur local et communiquez le code d’invitation
  uniquement aux utilisateurs autorisés.
- `FRONTEND_URL` et `ALLOWED_ORIGINS` : URL exacte du déploiement Vercel.
- `SMTP_USER` et `SMTP_PASS` : compte Gmail et mot de passe d’application
  Google. Le Blueprint configure `smtp.gmail.com` sur le port 587; le
  destinataire des alertes est `commercial@sfed.ma`.

Dans Vercel, configurez `REACT_APP_API_URL=https://<API-RENDER>/api` puis
redéployez après chaque changement de variable d’environnement.

## Collecte icCar

La collecte utilise le navigateur icCar déjà connecté sur un PC local. Gardez
ce PC et `npm run iccar:agent` actifs; le collecteur doit être configuré avec
`HJB_TRACKING_API_URL=https://<API-RENDER>/api`. Le service gratuit n’offre ni
disponibilité garantie ni continuité si le PC, le réseau ou la session icCar
s’arrête.

Les endpoints de flotte et Socket.IO nécessitent un compte utilisateur. Les
inscriptions publiques exigent le code d’invitation Render. Les connexions
Google/Apple ne sont pas activées tant que la vérification officielle de leurs
jetons n’est pas configurée.
