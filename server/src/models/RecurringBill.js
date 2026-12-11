const mongoose = require('mongoose');

const recurringBillSchema = new mongoose.Schema(
  {
    group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true, index: true },
    description: { type: String, required: [true, 'Description is required'], trim: true, maxlength: 100 },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [1, 'Amount must be greater than 0'],
      validate: { validator: Number.isInteger, message: 'Amount must be in whole paise' },
    },
    category: { type: String, default: 'Utilities' },
    paidBy: { type: String, required: true },
    splitAmong: { type: [String], required: true },
    shares: { type: Map, of: Number, default: undefined },
    lastLoggedAt: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model('RecurringBill', recurringBillSchema);
