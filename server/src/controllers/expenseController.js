const Expense = require('../models/Expense');
const PaymentRequest = require('../models/PaymentRequest');
const HttpError = require('../utils/httpError');
const { findGroup } = require('./groupController');
const { formatRupees, logActivity } = require('../utils/activity');

async function clearStalePayments(groupId, actorName) {
  const res = await PaymentRequest.updateMany(
    { group: groupId, status: 'pending' },
    { status: 'declined' }
  );
  if (res.modifiedCount > 0) {
    await logActivity(
      groupId,
      actorName,
      'payment_declined',
      `Cleared ${res.modifiedCount} pending payment acknowledgement(s) because group expenses changed`
    );
  }
}

// Keep only allowed fields and make sure every name belongs to the group.
function readExpense(body, group) {
  const { description, amount, category, paidBy, splitAmong, shares, isSettlement } = body;
  if (!group.members.includes(paidBy)) {
    throw new HttpError(400, 'Everyone in the expense must be a group member');
  }

  if (shares && typeof shares === 'object' && !Array.isArray(shares)) {
    const entries = Object.entries(shares);
    let total = 0;
    const cleanShares = {};
    for (const [name, val] of entries) {
      if (!group.members.includes(name)) {
        throw new HttpError(400, 'Everyone in the expense must be a group member');
      }
      if (!Number.isInteger(val) || val < 0) {
        throw new HttpError(400, 'Each custom share must be a non-negative whole paisa amount');
      }
      if (val > 0) cleanShares[name] = val;
      total += val;
    }
    const activeMembers = Object.keys(cleanShares);
    if (activeMembers.length === 0) {
      throw new HttpError(400, 'Select at least one person');
    }
    if (total !== amount) {
      throw new HttpError(400, 'Custom shares must add up to the total amount');
    }
    return {
      description,
      amount,
      category: category || 'Other',
      paidBy,
      splitAmong: activeMembers,
      shares: cleanShares,
      isSettlement,
    };
  }

  if (!Array.isArray(splitAmong)) throw new HttpError(400, 'splitAmong must be a list of names');

  const names = [paidBy, ...splitAmong];
  if (names.some((n) => !group.members.includes(n))) {
    throw new HttpError(400, 'Everyone in the expense must be a group member');
  }
  if (new Set(splitAmong).size !== splitAmong.length) {
    throw new HttpError(400, 'splitAmong has duplicate names');
  }
  return {
    description,
    amount,
    category: category || 'Other',
    paidBy,
    splitAmong,
    shares: undefined,
    isSettlement,
  };
}

exports.readExpense = readExpense;

exports.createExpense = async (req, res) => {
  const group = await findGroup(req.params.groupId, req.user.id);
  const expense = await Expense.create({ ...readExpense(req.body, group), group: group._id });
  await clearStalePayments(group._id, req.user.name);
  await logActivity(
    group._id,
    req.user.name,
    'expense_added',
    `${req.user.name} added "${expense.description}" (${formatRupees(expense.amount)}, paid by ${expense.paidBy})`
  );
  res.status(201).json(expense);
};

exports.updateExpense = async (req, res) => {
  const group = await findGroup(req.params.groupId, req.user.id);
  const expense = await Expense.findOne({ _id: req.params.expenseId, group: group._id });
  if (!expense) throw new HttpError(404, 'Expense not found');
  expense.set(readExpense(req.body, group));
  const saved = await expense.save();
  await clearStalePayments(group._id, req.user.name);
  await logActivity(
    group._id,
    req.user.name,
    'expense_edited',
    `${req.user.name} updated "${saved.description}" (${formatRupees(saved.amount)})`
  );
  res.json(saved);
};

exports.deleteExpense = async (req, res) => {
  const group = await findGroup(req.params.groupId, req.user.id);
  const result = await Expense.findOneAndDelete({ _id: req.params.expenseId, group: group._id });
  if (!result) throw new HttpError(404, 'Expense not found');
  await clearStalePayments(group._id, req.user.name);
  await logActivity(
    group._id,
    req.user.name,
    'expense_deleted',
    `${req.user.name} deleted "${result.description}" (${formatRupees(result.amount)})`
  );
  res.status(204).end();
};

exports.clearStalePayments = clearStalePayments;
