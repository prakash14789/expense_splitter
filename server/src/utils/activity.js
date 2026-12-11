const ActivityLog = require('../models/ActivityLog');

exports.formatRupees = (paise) => `₹${(paise / 100).toFixed(2)}`;

exports.logActivity = async (groupId, actor, action, message) => {
  await ActivityLog.create({ group: groupId, actor, action, message });
};
