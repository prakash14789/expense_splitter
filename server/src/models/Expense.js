const mongoose = require('mongoose');

const GROUP_CATEGORIES = ['Rent', 'Food', 'Travel', 'Utilities', 'Shopping', 'Other'];

const expenseSchema = new mongoose.Schema(
  {
    group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true, index: true },
    description: { type: String, required: [true, 'Description is required'], trim: true, maxlength: 100 },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [1, 'Amount must be greater than 0'],
      validate: { validator: Number.isInteger, message: 'Amount must be in whole paise' },
    },
    category: { type: String, enum: GROUP_CATEGORIES, default: 'Other' },
    paidBy: { type: String, required: [true, 'Payer is required'] },
    splitAmong: {
      type: [String],
      validate: { validator: (l) => l.length > 0, message: 'Select at least one person' },
    },
    shares: { type: Map, of: Number, default: undefined },
    // A settlement is a repayment: paidBy = debtor, splitAmong = [creditor].
    isSettlement: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Expense', expenseSchema);
