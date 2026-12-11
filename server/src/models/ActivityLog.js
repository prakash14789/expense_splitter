const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema(
  {
    group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true, index: true },
    actor: { type: String, required: true, trim: true },
    action: {
      type: String,
      required: true,
      enum: [
        'group_created',
        'member_joined',
        'expense_added',
        'expense_edited',
        'expense_deleted',
        'payment_sent',
        'payment_confirmed',
        'payment_declined',
      ],
    },
    message: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ActivityLog', activityLogSchema);
