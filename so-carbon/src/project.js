// The project's rules. Money is whole dong, carbon is whole kg, area is 1/100 ha.

export const STATUS = {
  noData: 'Chưa đủ số đo',
  needsEvidence: 'Cần bổ sung bằng chứng',
  complete: 'Đủ bằng chứng',
};

export const REASONS = {
  outlier: 'Số đo bất thường',
  wrongPosition: 'Sai vị trí',
  duplicate: 'Đo trùng',
  other: 'Lý do khác',
};

const sum = (items, value) => items.reduce((s, item) => s + value(item), 0);

/** Names of the evidence a plot lacks. */
export const missingEvidence = (plot) => [
  ...(plot.measuredBy ? [] : ['người đo']),
  ...(plot.measuredAt ? [] : ['thời điểm']),
  ...(plot.position ? [] : ['tọa độ kèm sai số']),
  ...(plot.hasPhoto ? [] : ['ảnh']),
];

export const costOf = (expense) => sum(expense.shares, (s) => s.dong);
export const isSplit = (expense) => expense.shares.length > 1;
export const costFor = (expense, lotId) =>
  sum(expense.shares.filter((s) => s.lotId === lotId), (s) => s.dong);

/** Moves `part` to `lotId`, or to the shared costs when null. The amount paid never changes. */
export function splitExpense(expense, part, lotId) {
  if (isSplit(expense)) throw new Error('Already split');
  const [from] = expense.shares;
  if (from.lotId === lotId) throw new Error('Same lot');
  if (!Number.isInteger(part) || part <= 0 || part >= from.dong) throw new RangeError('part');
  return { ...expense, shares: [{ ...from, dong: from.dong - part }, { lotId, dong: part }] };
}

export const mergeExpense = (expense) => ({
  ...expense,
  shares: [{ lotId: expense.shares[0].lotId, dong: costOf(expense) }],
});

/** Only a gain has a cost per tonne. */
export const dongPerTonne = ({ kg, dong }) => (kg > 0 ? Math.round((dong * 1000) / kg) : null);

export class Project {
  #plots;
  #expenses;

  constructor({ lots, plots, expenses, year, previousYear }) {
    this.lots = lots;
    this.year = year;
    this.previousYear = previousYear;
    this.#plots = [...plots];
    this.#expenses = [...expenses];
  }

  lotById(id) {
    return this.lots.find((l) => l.id === id);
  }

  nameOf(lotId) {
    return this.lotById(lotId)?.name ?? 'Chung cả dự án';
  }

  plotsOf(lot, year = this.year) {
    return this.#plots.filter((p) => p.lotId === lot.id && p.year === year);
  }

  /** Carbon of a lot in one period, or null when no plot counts. */
  estimate(lot, year = this.year) {
    const values = this.plotsOf(lot, year).filter((p) => !p.excluded).map((p) => p.kgPerHa);
    if (!values.length) return null;
    return {
      kg: Math.round((lot.areaCentiHa * sum(values, (v) => v)) / (100 * values.length)),
      low: Math.min(...values),
      high: Math.max(...values),
      plotCount: values.length,
    };
  }

  /** A key of STATUS. */
  status(lot) {
    const counted = this.plotsOf(lot).filter((p) => !p.excluded);
    if (!counted.length) return 'noData';
    return counted.some((p) => missingEvidence(p).length) ? 'needsEvidence' : 'complete';
  }

  get totalDong() {
    return sum(this.#expenses, costOf);
  }

  /** Null gives the shared costs. */
  dongOf(lotId) {
    return sum(this.#expenses, (e) => costFor(e, lotId));
  }

  expensesOf(lotId) {
    return this.#expenses.filter((e) => e.shares.some((s) => s.lotId === lotId));
  }

  get totalKg() {
    return sum(this.lots, (l) => this.estimate(l)?.kg ?? 0);
  }

  get measuredArea() {
    return this.#areaShare((l) => this.estimate(l));
  }

  get completeArea() {
    return this.#areaShare((l) => this.status(l) === 'complete');
  }

  #areaShare(test) {
    return sum(this.lots.filter(test), (l) => l.areaCentiHa) / sum(this.lots, (l) => l.areaCentiHa);
  }

  /** Difference between the periods, over the lots measured in both. Null when there is none. */
  changeOf(among) {
    const lots = among.filter((l) => this.estimate(l) && this.estimate(l, this.previousYear));
    if (!lots.length) return null;
    const since = this.#expenses.filter((e) => Number(e.date.slice(0, 4)) > this.previousYear);
    return {
      kg: sum(lots, (l) => this.estimate(l).kg - this.estimate(l, this.previousYear).kg),
      dong: sum(lots, (l) => sum(since, (e) => costFor(e, l.id))),
      lotCount: lots.length,
    };
  }

  /** `reason` is a key of REASONS. */
  exclude(plotId, reason) {
    this.#plots = this.#plots.map((p) => (p.id === plotId ? { ...p, excluded: reason } : p));
  }

  restore(plotId) {
    this.exclude(plotId, null);
  }

  split(expenseId, part, lotId) {
    this.#replace(expenseId, (e) => splitExpense(e, part, lotId));
  }

  merge(expenseId) {
    this.#replace(expenseId, mergeExpense);
  }

  #replace(id, change) {
    this.#expenses = this.#expenses.map((e) => (e.id === id ? change(e) : e));
  }
}
