const crypto = require('crypto');
const Group = require('../models/Group');
const Expense = require('../models/Expense');
const ActivityLog = require('../models/ActivityLog');
const PaymentRequest = require('../models/PaymentRequest');
const RecurringBill = require('../models/RecurringBill');
const HttpError = require('../utils/httpError');
const { calculateBalances, suggestSettlements } = require('../utils/balance');
const { logActivity } = require('../utils/activity');

const makeInviteCode = () => crypto.randomBytes(6).toString('hex');

function extractInviteCode(input) {
  const raw = String(input || '').trim();
  if (!raw) return '';
  try {
    const url = new URL(raw);
    return (url.searchParams.get('invite') || '').trim();
  } catch {
    const match = raw.match(/[?&]invite=([a-zA-Z0-9_-]+)/);
    return match ? match[1] : raw;
  }
}

async function findGroup(id, userId) {
  const group = await Group.findOne({
    _id: id,
    $or: [{ owner: userId }, { memberUsers: userId }],
  });
  if (!group) throw new HttpError(404, 'Group not found');
  return group;
}

exports.findGroup = findGroup;

exports.listGroups = async (req, res) => {
  const groups = await Group.find({
    $or: [{ owner: req.user.id }, { memberUsers: req.user.id }],
  })
    .sort({ createdAt: -1 })
    .lean();

  const groupIds = groups.map((g) => g._id);
  const pending = groupIds.length
    ? await PaymentRequest.find({ group: { $in: groupIds }, status: 'pending' }).lean()
    : [];

  const myName = req.user.name.trim().toLowerCase();
  const counts = {};
  for (const p of pending) {
    const key = String(p.group);
    if (!counts[key]) counts[key] = { pendingCount: 0, awaitingMeCount: 0 };
    counts[key].pendingCount += 1;
    if (p.to.trim().toLowerCase() === myName) {
      counts[key].awaitingMeCount += 1;
    }
  }

  res.json(
    groups.map((g) => ({
      ...g,
      pendingCount: counts[String(g._id)]?.pendingCount || 0,
      awaitingMeCount: counts[String(g._id)]?.awaitingMeCount || 0,
    }))
  );
};

exports.createGroup = async (req, res) => {
  const { name, members } = req.body;
  const rawList = Array.isArray(members) ? members : [];
  const cleaned = rawList.map((m) => String(m).trim()).filter(Boolean);

  // Always include the creator's account name if not already listed.
  const hasCreator = cleaned.some((m) => m.toLowerCase() === req.user.name.toLowerCase());
  const finalMembers = hasCreator ? cleaned : [req.user.name, ...cleaned];

  const group = await Group.create({
    name,
    members: finalMembers,
    owner: req.user.id,
    memberUsers: [req.user.id],
    inviteCode: makeInviteCode(),
  });
  await logActivity(group._id, req.user.name, 'group_created', `${req.user.name} created group "${group.name}"`);
  res.status(201).json(group);
};

exports.joinGroup = async (req, res) => {
  const code = extractInviteCode(req.body?.code);
  if (!code) throw new HttpError(400, 'Invite link or code is required');

  const group = await Group.findOne({ inviteCode: code });
  if (!group) throw new HttpError(404, 'Invalid or expired invite link');

  const alreadyLinked =
    String(group.owner) === String(req.user.id) ||
    group.memberUsers.some((id) => String(id) === String(req.user.id));

  if (alreadyLinked) {
    return res.json({ group, alreadyMember: true });
  }

  group.memberUsers.push(req.user.id);
  let memberName = req.user.name.trim();
  const hasName = (candidate) =>
    group.members.some((m) => m.toLowerCase() === candidate.toLowerCase());

  if (hasName(memberName)) {
    const emailPrefix = String(req.user.email || '').split('@')[0];
    const withEmail = emailPrefix ? `${memberName} (${emailPrefix})`.slice(0, 30) : `${memberName} (2)`.slice(0, 30);
    if (!hasName(withEmail)) {
      memberName = withEmail;
    } else {
      let n = 2;
      while (hasName(`${memberName} (${n})`)) n += 1;
      memberName = `${memberName} (${n})`.slice(0, 30);
    }
  }

  group.members.push(memberName);
  await group.save();
  await logActivity(group._id, memberName, 'member_joined', `${memberName} joined the group via invite link`);
  res.json({ group, alreadyMember: false });
};

exports.leaveGroup = async (req, res) => {
  const group = await findGroup(req.params.groupId, req.user.id);
  if (String(group.owner) === String(req.user.id)) {
    throw new HttpError(400, 'Group creator cannot leave — delete the group instead');
  }
  const expenses = await Expense.find({ group: group._id });
  const balances = calculateBalances(group.members, expenses);
  const myBalance = balances[req.user.name] ?? 0;
  if (myBalance !== 0) {
    throw new HttpError(400, 'Settle your balance to ₹0.00 before leaving the group');
  }
  group.memberUsers = group.memberUsers.filter((id) => String(id) !== String(req.user.id));
  await group.save();
  await logActivity(group._id, req.user.name, 'member_joined', `${req.user.name} left the group`);
  res.status(204).end();
};

// Group details plus its expenses, balances, suggested payments, pending confirmations and activity logs.
exports.getGroup = async (req, res) => {
  const group = await findGroup(req.params.groupId, req.user.id);
  if (!group.inviteCode) {
    group.inviteCode = makeInviteCode();
    await group.save();
  }
  const [expenses, paymentRequests, activities, recurringBills] = await Promise.all([
    Expense.find({ group: group._id }).sort({ createdAt: -1 }),
    PaymentRequest.find({ group: group._id, status: 'pending' }).sort({ createdAt: -1 }),
    ActivityLog.find({ group: group._id }).sort({ createdAt: -1 }).limit(50),
    RecurringBill.find({ group: group._id }).sort({ createdAt: -1 }),
  ]);
  const balances = calculateBalances(group.members, expenses);
  res.json({
    group,
    expenses,
    balances,
    settlements: suggestSettlements(balances),
    paymentRequests,
    activities,
    recurringBills,
  });
};

exports.deleteGroup = async (req, res) => {
  const group = await Group.findOne({ _id: req.params.groupId, owner: req.user.id });
  if (!group) throw new HttpError(404, 'Only the group creator can delete this group');
  await Promise.all([
    Expense.deleteMany({ group: group._id }),
    PaymentRequest.deleteMany({ group: group._id }),
    ActivityLog.deleteMany({ group: group._id }),
    RecurringBill.deleteMany({ group: group._id }),
  ]);
  await group.deleteOne();
  res.status(204).end();
};
