const test = require('node:test');
const assert = require('node:assert');
const { splitEqually, calculateBalances, suggestSettlements } = require('../src/utils/balance');

test('split keeps every paisa', () => {
  const shares = splitEqually(10000, ['A', 'B', 'C']).map((s) => s.share);
  assert.deepStrictEqual(shares, [3334, 3333, 3333]);
});

test('balances add up to zero', () => {
  const b = calculateBalances(['A', 'B', 'C'], [{ amount: 30000, paidBy: 'A', splitAmong: ['A', 'B', 'C'] }]);
  assert.deepStrictEqual(b, { A: 20000, B: -10000, C: -10000 });
});

test('settlements clear all debts', () => {
  const balances = { A: 500, B: 300, C: -600, D: -200 };
  const result = { ...balances };
  suggestSettlements(balances).forEach(({ from, to, amount }) => {
    result[from] += amount;
    result[to] -= amount;
  });
  assert.ok(Object.values(result).every((v) => v === 0));
});

test('custom shares split calculates exact balances and settlements', () => {
  const members = ['Person 1', 'Person 2', 'Person 3', 'Person 4'];
  const expenses = [
    {
      amount: 30000,
      paidBy: 'Person 1',
      splitAmong: members,
      shares: { 'Person 1': 8000, 'Person 2': 2000, 'Person 3': 15000, 'Person 4': 5000 },
    },
  ];
  const balances = calculateBalances(members, expenses);
  assert.deepStrictEqual(balances, {
    'Person 1': 22000,
    'Person 2': -2000,
    'Person 3': -15000,
    'Person 4': -5000,
  });
  assert.deepStrictEqual(suggestSettlements(balances), [
    { from: 'Person 3', to: 'Person 1', amount: 15000 },
    { from: 'Person 4', to: 'Person 1', amount: 5000 },
    { from: 'Person 2', to: 'Person 1', amount: 2000 },
  ]);
});
