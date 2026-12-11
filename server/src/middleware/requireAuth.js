const HttpError = require('../utils/httpError');
const { verifyToken } = require('../utils/auth');

module.exports = function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const payload = verifyToken(token);
  if (!payload) {
    return next(new HttpError(401, 'Please log in to continue'));
  }
  req.user = { id: payload.sub, name: payload.name, email: payload.email };
  return next();
};
