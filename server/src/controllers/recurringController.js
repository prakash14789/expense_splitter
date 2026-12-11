const RecurringBill = require('../models/RecurringBill');
const Expense = require('../models/Expense');
const HttpError = require('../utils/httpError');
const { findGroup } = require('./groupController');
const { readExpense, clearStalePayments } = require('./expenseController');
const { formatRupees, logActivity } = require('../utils/activity');

exports.createRecurring = async (req, res) => {
  const group = await findGroup(req.params.groupId, req.user.id);
  const parsed = readExpense(req.body, group);
  const bill = await RecurringBill.create({
    group: group._id,
    description: parsed.description,
    amount: parsed.amount,
    category: parsed.category || 'Utilities',
    paidBy: parsed.paidBy,
    splitAmong: parsed.splitAmong,
    shares: parsed.shares,
  });
  res.status(201).json(bill);
};

exports.logRecurring = async (req, res) => {
  const group = await findGroup(req.params.groupId, req.user.id);
  const bill = await RecurringBill.findOne({ _id: req.params.billId, group: group._id });
  if (!bill) throw new HttpError(404, 'Recurring bill not found');

  const expense = await Expense.create({
    group: group._id,
    description: bill.description,
    amount: bill.amount,
    category: bill.category || 'Utilities',
    paidBy: bill.paidBy,
    splitAmong: bill.splitAmong,
    shares: bill.shares,
  });

  bill.lastLoggedAt = new Date();
  await bill.save();
  await clearStalePayments(group._id, req.user.name);

  await logActivity(
    group._id,
    req.user.name,
    'expense_added',
    `${req.user.name} logged recurring bill "${bill.description}" (${formatRupees(bill.amount)}, paid by ${bill.paidBy})`
  );

  res.status(201).json(expense);
};

exports.deleteRecurring = async (req, res) => {
  const group = await findGroup(req.params.groupId, req.user.id);
  const result = await RecurringBill.findOneAndDelete({ _id: req.params.billId, group: group._id });
  if (!result) throw new HttpError(404, 'Recurring bill not found');
  res.status(204).end();
};
