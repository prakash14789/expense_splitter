// All money is stored in paise (integers) to avoid floating point errors.

// Split an amount equally. Leftover paise go to the first few people.
function splitEqually(amount, people) {
  const base = Math.floor(amount / people.length);
  const extra = amount % people.length;
  return people.map((name, i) => ({ name, share: base + (i < extra ? 1 : 0) }));
}

// Positive balance: should receive money. Negative: owes money.
function calculateBalances(members, expenses) {
  const balances = {};
  members.forEach((m) => (balances[m] = 0));

  expenses.forEach(({ amount, paidBy, splitAmong, shares }) => {
    balances[paidBy] += amount;
    const shareEntries = shares
      ? Object.entries(shares instanceof Map ? Object.fromEntries(shares) : shares)
      : null;
    if (shareEntries && shareEntries.length > 0) {
      shareEntries.forEach(([name, share]) => {
        if (balances[name] !== undefined) balances[name] -= share;
      });
    } else {
      splitEqually(amount, splitAmong).forEach(({ name, share }) => {
        balances[name] -= share;
      });
    }
  });
  return balances;
}

// Greedy: the biggest debtor pays the biggest creditor until everyone is at zero.
function suggestSettlements(balances) {
  const list = Object.entries(balances).map(([name, value]) => ({ name, value }));
  const creditors = list.filter((p) => p.value > 0).sort((a, b) => b.value - a.value);
  const debtors = list
    .filter((p) => p.value < 0)
    .map((p) => ({ name: p.name, value: -p.value }))
    .sort((a, b) => b.value - a.value);

  const settlements = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].value, creditors[j].value);
    settlements.push({ from: debtors[i].name, to: creditors[j].name, amount });
    debtors[i].value -= amount;
    creditors[j].value -= amount;
    if (debtors[i].value === 0) i++;
    if (creditors[j].value === 0) j++;
  }
  return settlements;
}

module.exports = { splitEqually, calculateBalances, suggestSettlements };
