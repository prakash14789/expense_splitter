const mongoose = require('mongoose');

const groupSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    memberUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true }],
    inviteCode: { type: String, unique: true, sparse: true, index: true },
    name: { type: String, required: [true, 'Group name is required'], trim: true, maxlength: 50 },
    members: {
      type: [{ type: String, trim: true, required: true, maxlength: 30 }],
      validate: [
        {
          validator: (list) => list.length >= 1,
          message: 'A group needs at least 1 member',
        },
        {
          validator: (list) => new Set(list.map((n) => n.toLowerCase())).size === list.length,
          message: 'Member names must be unique',
        },
      ],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Group', groupSchema);
