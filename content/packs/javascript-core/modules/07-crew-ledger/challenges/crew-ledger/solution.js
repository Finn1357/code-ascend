const toCents = (credits) => Math.round(credits * 100);

function validate(expenses) {
  expenses.forEach((expense, index) => {
    const valid =
      expense !== null &&
      typeof expense === 'object' &&
      typeof expense.paidBy === 'string' &&
      expense.paidBy !== '' &&
      Number.isFinite(expense.amount) &&
      expense.amount > 0 &&
      Array.isArray(expense.split) &&
      expense.split.length > 0 &&
      expense.split.every((name) => typeof name === 'string' && name !== '');
    if (!valid) throw new Error(`invalid expense #${index + 1}`);
  });
}

/** Net balance per person in credits: positive = gets money back, negative = owes. */
export function balances(expenses) {
  validate(expenses);
  const cents = new Map();
  const add = (name, amount) => cents.set(name, (cents.get(name) ?? 0) + amount);
  for (const { paidBy, amount, split } of expenses) {
    const total = toCents(amount);
    const share = Math.floor(total / split.length);
    let rest = total - share * split.length;
    add(paidBy, total);
    for (const name of split) {
      const extra = rest > 0 ? 1 : 0;
      rest -= extra;
      add(name, -(share + extra));
    }
  }
  const names = [...cents.keys()].sort((a, b) => a.localeCompare(b));
  return Object.fromEntries(names.map((name) => [name, cents.get(name) / 100]));
}

/** Transfers that bring every balance to zero: the biggest debtor pays the biggest creditor, ties by name. */
export function settle(balanceMap) {
  const people = Object.entries(balanceMap).map(([name, credits]) => ({ name, cents: toCents(credits) }));
  if (people.reduce((sum, p) => sum + p.cents, 0) !== 0) throw new Error('balances do not add up');
  const transfers = [];
  for (;;) {
    const debtors = people.filter((p) => p.cents < 0).sort((a, b) => a.cents - b.cents || a.name.localeCompare(b.name));
    const creditors = people.filter((p) => p.cents > 0).sort((a, b) => b.cents - a.cents || a.name.localeCompare(b.name));
    if (debtors.length === 0 || creditors.length === 0) return transfers;
    const [from] = debtors;
    const [to] = creditors;
    const amount = Math.min(-from.cents, to.cents);
    from.cents += amount;
    to.cents -= amount;
    transfers.push({ from: from.name, to: to.name, amount: amount / 100 });
  }
}

/** The settlement as text, one transfer per line, or "ALL SETTLED". */
export function ledger(expenses) {
  const transfers = settle(balances(expenses));
  if (transfers.length === 0) return 'ALL SETTLED';
  return transfers.map((t) => `${t.from} pays ${t.to} ${t.amount.toFixed(2)} cr`).join('\n');
}
