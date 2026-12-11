const User = require('../models/User');
const HttpError = require('../utils/httpError');
const { hashPassword, signToken, verifyPassword } = require('../utils/auth');

const toPublicUser = (user) => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
  monthlyBudget: user.monthlyBudget || 0,
});

exports.register = async (req, res) => {
  const { name, email, password } = req.body;
  if (!password || String(password).length < 6) {
    throw new HttpError(400, 'Password must be at least 6 characters');
  }
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new HttpError(409, 'An account with this email already exists');
  }
  const user = await User.create({
    name,
    email: normalizedEmail,
    passwordHash: hashPassword(String(password)),
  });
  res.status(201).json({ token: signToken(user), user: toPublicUser(user) });
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });
  if (!user || !verifyPassword(String(password || ''), user.passwordHash)) {
    throw new HttpError(401, 'Invalid email or password');
  }
  res.json({ token: signToken(user), user: toPublicUser(user) });
};

exports.me = async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) throw new HttpError(404, 'User not found');
  res.json({ user: toPublicUser(user) });
};

exports.updateBudget = async (req, res) => {
  const budget = Number(req.body?.monthlyBudget);
  if (!Number.isInteger(budget) || budget < 0) {
    throw new HttpError(400, 'Monthly budget must be a non-negative whole paisa amount');
  }
  const user = await User.findByIdAndUpdate(
    req.user.id,
    { monthlyBudget: budget },
    { new: true }
  );
  res.json({ user: toPublicUser(user) });
};
