const jwt = require('jsonwebtoken');

const requireUserToken = (req, res, next) => {
  const authorization = req.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Authentification requise.' });

  try {
    jwt.verify(token, process.env.JWT_SECRET || 'secret_key_hjb');
    return next();
  } catch (error) {
    return res.status(401).json({ error: 'Jeton invalide ou expiré.' });
  }
};

module.exports = requireUserToken;
