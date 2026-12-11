const PaymentRequest = require('../models/PaymentRequest');
const Expense = require('../models/Expense');
const HttpError = require('../utils/httpError');
const { findGroup } = require('./groupController');
const { formatRupees, logActivity } = require('../utils/activity');

exports.requestPayment = async (req, res) => {
  const group = await findGroup(req.params.groupId, req.user.id);
  const { from, to, amount } = req.body;

  if (!group.members.includes(from) || !group.members.includes(to) || from === to) {
    throw new HttpError(400, 'Invalid payer or receiver for this group');
  }
  if (!Number.isInteger(amount) || amount < 1) {
    throw new HttpError(400, 'Amount must be greater than 0');
  }

  const existing = await PaymentRequest.findOne({
    group: group._id,
    from,
    to,
    status: 'pending',
  });
  if (existing) {
    throw new HttpError(409, `A payment from ${from} to ${to} is already awaiting confirmation`);
  }

  const pr = await PaymentRequest.create({
    group: group._id,
    from,
    to,
    amount,
    requestedBy: req.user.id,
  });

  await logActivity(
    group._id,
    req.user.name,
    'payment_sent',
    `${req.user.name} sent a payment acknowledgement of ${formatRupees(amount)} from ${from} to ${to}`
  );

  res.status(201).json(pr);
};

exports.confirmPayment = async (req, res) => {
  const group = await findGroup(req.params.groupId, req.user.id);
  const pr = await PaymentRequest.findOne({
    _id: req.params.paymentId,
    group: group._id,
    status: 'pending',
  });
  if (!pr) throw new HttpError(404, 'Pending payment not found');

  const isReceiver = req.user.name.trim().toLowerCase() === pr.to.trim().toLowerCase();
  const isOwner = String(group.owner) === String(req.user.id);
  if (!isReceiver && !isOwner) {
    throw new HttpError(403, `Only ${pr.to} (or the group creator) can confirm receipt`);
  }

  pr.status = 'confirmed';
  pr.confirmedBy = req.user.id;
  await pr.save();

  await Expense.create({
    group: group._id,
    description: `${pr.from} paid ${pr.to}`,
    amount: pr.amount,
    paidBy: pr.from,
    splitAmong: [pr.to],
    isSettlement: true,
  });

  await logActivity(
    group._id,
    req.user.name,
    'payment_confirmed',
    `${req.user.name} verified receipt of ${formatRupees(pr.amount)} from ${pr.from} and marked it paid`
  );

  res.json(pr);
};

exports.declinePayment = async (req, res) => {
  const group = await findGroup(req.params.groupId, req.user.id);
  const pr = await PaymentRequest.findOne({
    _id: req.params.paymentId,
    group: group._id,
    status: 'pending',
  });
  if (!pr) throw new HttpError(404, 'Pending payment not found');

  const isReceiver = req.user.name.trim().toLowerCase() === pr.to.trim().toLowerCase();
  const isOwner = String(group.owner) === String(req.user.id);
  const isRequester = String(pr.requestedBy) === String(req.user.id);
  if (!isReceiver && !isOwner && !isRequester) {
    throw new HttpError(403, 'Not allowed to decline this payment');
  }

  pr.status = 'declined';
  await pr.save();

  await logActivity(
    group._id,
    req.user.name,
    'payment_declined',
    `${req.user.name} declined payment acknowledgement of ${formatRupees(pr.amount)} (${pr.from} → ${pr.to})`
  );

  res.json(pr);
};
