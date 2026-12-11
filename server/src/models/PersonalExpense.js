const mongoose = require('mongoose');

const CATEGORIES = ['Food', 'Travel', 'Bills', 'Shopping', 'Health', 'Other'];

const personalExpenseSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: 100,
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [1, 'Amount must be greater than 0'],
      validate: { validator: Number.isInteger, message: 'Amount must be in whole paise' },
    },
    category: {
      type: String,
      enum: CATEGORIES,
      default: 'Other',
    },
    spentAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PersonalExpense', personalExpenseSchema);
module.exports.CATEGORIES = CATEGORIES;
