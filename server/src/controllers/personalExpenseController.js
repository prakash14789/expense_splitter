const PersonalExpense = require('../models/PersonalExpense');
const HttpError = require('../utils/httpError');

exports.listPersonalExpenses = async (req, res) => {
  const items = await PersonalExpense.find({ owner: req.user.id }).sort({ spentAt: -1, createdAt: -1 });
  res.json(items);
};

exports.createPersonalExpense = async (req, res) => {
  const { description, amount, category, spentAt } = req.body;
  const item = await PersonalExpense.create({
    owner: req.user.id,
    description,
    amount,
    category: category || 'Other',
    spentAt: spentAt ? new Date(spentAt) : new Date(),
  });
  res.status(201).json(item);
};

exports.updatePersonalExpense = async (req, res) => {
  const { description, amount, category, spentAt } = req.body;
  const item = await PersonalExpense.findOne({ _id: req.params.id, owner: req.user.id });
  if (!item) throw new HttpError(404, 'Expense not found');
  item.set({
    description,
    amount,
    category: category || 'Other',
    spentAt: spentAt ? new Date(spentAt) : item.spentAt,
  });
  res.json(await item.save());
};

exports.deletePersonalExpense = async (req, res) => {
  const result = await PersonalExpense.findOneAndDelete({
    _id: req.params.id,
    owner: req.user.id,
  });
  if (!result) throw new HttpError(404, 'Expense not found');
  res.status(204).end();
};
