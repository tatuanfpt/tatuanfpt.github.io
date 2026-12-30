import {
  formatArea,
  formatDate,
  formatDensity,
  formatDong,
  formatMeters,
  formatPercent,
  formatTime,
  formatTonnes,
  parseDong,
} from './format.js';
import {
  costFor,
  costOf,
  dongPerTonne,
  isSplit,
  missingEvidence,
  REASONS,
  STATUS,
} from './project.js';

const TITLE = 'Sổ dự án carbon rừng';
const MOCK_NOTICE = 'Bản thử, mọi số liệu đều là dữ liệu giả';

/** Creates an element. Strings become text nodes, so nothing is parsed as HTML. */
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (name.startsWith('on')) el.addEventListener(name.slice(2), value);
    else el.setAttribute(name, value === true ? '' : value);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined));
  return el;
}

/** Draws the project and keeps it in step with the address, `#lo-1` for a lot. */
export function mountUi(document, project) {
  const window = document.defaultView;
  const $ = (id) => document.getElementById(id);
  const wide = window.matchMedia('(min-width: 60rem)');
  const view = { metric: 'cost', editing: null };
  let overviewScroll = 0;

  const address = () => window.location.hash.slice(1);
  const openLot = () => project.lotById(address());

  /** Rebuilds both panes. Elements with a `data-key` keep the focus across a rebuild. */
  function render() {
    const key = document.activeElement?.dataset?.key;
    const lot = openLot();
    // A wide screen always has room for a lot, so it shows the first one.
    const shown = lot ?? (wide.matches ? project.lots[0] : null);
    document.body.classList.toggle('lot-open', Boolean(lot));
    document.title = lot ? `${lot.name} · ${TITLE}` : TITLE;
    $('overview').replaceChildren(...overview(shown));
    $('lot').replaceChildren(...(shown ? lotView(shown) : []));
    if (key) focusKey(key);
  }

  function focusKey(key) {
    const el = document.querySelector(`[data-key="${CSS.escape(key)}"]`);
    el?.focus({ preventScroll: true });
  }

  function change(action, message) {
    action();
    render();
    $('status').textContent = message();
  }

  // Overview

  function overview(shown) {
    const costFirst = view.metric === 'cost';
    const cost = total(
      'Đã chi',
      formatDong(project.totalDong),
      `Trong đó chi phí chung ${formatDong(project.dongOf(null))}`,
      costFirst,
    );
    const carbon = total(
      'Trữ lượng carbon ước tính (CO₂e)',
      formatTonnes(project.totalKg),
      `Tính được trên ${formatPercent(project.measuredArea)} diện tích, ` +
        `${formatPercent(project.completeArea)} đủ bằng chứng`,
      !costFirst,
    );
    const shared = project.expensesOf(null);
    return [
      h('h1', {}, TITLE),
      h('p', { class: 'small' }, MOCK_NOTICE),
      address() && !openLot() ? h('p', { class: 'strong gap' }, 'Link này không trỏ đến lô nào.') : null,
      metricToggle(),
      ...(costFirst ? [cost, carbon] : [carbon, cost]),
      changeBlock(project.changeOf(project.lots), project.lots.length),
      h('h2', {}, 'Các lô rừng'),
      h(
        'p',
        { class: 'keys small' },
        h('span', { class: 'key money' }, '% chi phí các lô'),
        h('span', { class: 'key carbon' }, '% carbon ước tính'),
      ),
      h('ul', { class: 'lots' }, lotRows(shown)),
      h('h2', {}, 'Chi phí chung'),
      shared.length ? null : h('p', {}, 'Không còn khoản chung nào.'),
      ...shared.map((e) => expenseTile(e, null)),
    ].filter(Boolean);
  }

  const total = (label, value, note, large) =>
    h(
      'div',
      { class: large ? 'total large' : 'total' },
      h('p', {}, label),
      h('p', { class: 'value' }, value),
      h('p', { class: 'small' }, note),
    );

  function metricToggle() {
    const option = (metric, label) =>
      h(
        'label',
        { class: metric },
        h('input', {
          type: 'radio',
          name: 'metric',
          value: metric,
          checked: view.metric === metric,
          'data-key': `metric-${metric}`,
          onchange: () => {
            view.metric = metric;
            render();
          },
        }),
        h('span', {}, label),
      );
    return h(
      'fieldset',
      { class: 'toggle' },
      h('legend', { class: 'sr-only' }, 'Số đứng trước'),
      option('cost', 'Chi phí'),
      option('carbon', 'Carbon'),
    );
  }

  /** Difference from the previous period, worded so it is not read as credits. */
  function changeBlock(c, lotTotal) {
    const year = project.previousYear;
    if (!c) {
      return h('p', { class: 'gap' }, `Chưa so được với kỳ ${year} vì thiếu số đo ở một trong hai kỳ.`);
    }
    const perTonne = dongPerTonne(c);
    const scope = lotTotal ? ` Tính trên ${c.lotCount}/${lotTotal} lô có số đo ở cả hai kỳ.` : '';
    return h(
      'div',
      { class: 'gap' },
      h('p', { class: 'strong' }, `So với kỳ ${year}: ${formatTonnes(c.kg)}`),
      h('p', { class: 'small' }, `Chênh lệch trữ lượng, chưa phải tín chỉ.${scope}`),
      ...(perTonne === null
        ? []
        : [
            h(
              'p',
              { class: 'strong half-gap' },
              `Chi phí mỗi tấn chênh lệch: ≈ ${formatDong(Math.round(perTonne / 1000) * 1000)}`,
            ),
            h(
              'p',
              { class: 'small' },
              `Chi phí riêng của ${lotTotal ? 'các lô đó' : 'lô này'} sau năm ${year}, chưa gồm chi phí chung.`,
            ),
          ]),
    );
  }

  function lotRows(shown) {
    const lotsDong = project.totalDong - project.dongOf(null);
    const share = (part, all) => (all ? part / all : 0);
    const rows = project.lots.map((lot) => {
      const dong = project.dongOf(lot.id);
      const kg = project.estimate(lot)?.kg ?? null;
      return {
        lot,
        dong,
        kg,
        costShare: share(dong, lotsDong),
        carbonShare: share(kg ?? 0, project.totalKg),
      };
    });
    // One scale for every bar, so lengths compare across lots and measures.
    const longest = Math.max(0.01, ...rows.flatMap((r) => [r.costShare, r.carbonShare]));
    return rows.map((r) => lotRow(r, longest, r.lot === shown));
  }

  function lotRow({ lot, dong, kg, costShare, carbonShare }, longest, current) {
    const status = project.status(lot);
    const cost = formatDong(dong);
    const carbon = kg === null ? STATUS[status] : formatTonnes(kg);
    const [first, second] = view.metric === 'cost' ? [cost, carbon] : [carbon, cost];
    const spoken = [
      lot.name,
      formatArea(lot.areaCentiHa).replace('ha', 'héc ta'),
      `đã chi ${cost}`,
      ...(kg === null
        ? ['carbon chưa đủ số đo']
        : [`carbon ước tính ${carbon.replace('≈', 'khoảng')}`, STATUS[status]]),
    ].join(', ');
    return h(
      'li',
      {},
      h(
        'a',
        {
          href: `#${lot.id}`,
          'aria-label': spoken,
          'aria-current': current && 'true',
          'data-key': lot.id,
        },
        h(
          'span',
          { class: 'row' },
          h('span', {}, h('span', { class: 'strong' }, lot.name), h('span', { class: 'small' }, formatArea(lot.areaCentiHa))),
          h('span', { class: 'numbers' }, h('span', { class: 'first' }, first), h('span', { class: 'small' }, second)),
        ),
        bar('money', costShare / longest, formatPercent(costShare)),
        kg === null ? null : bar('carbon', carbonShare / longest, `≈ ${formatPercent(carbonShare)}`),
        status === 'needsEvidence' ? h('span', { class: 'flag' }, STATUS[status]) : null,
      ),
    );
  }

  function bar(kind, length, label) {
    const fill = h('span', { class: `fill ${kind}` });
    fill.style.width = `${length * 70}%`;
    return h('span', { class: 'bar' }, fill, h('span', {}, label));
  }

  // One lot

  function lotView(lot) {
    const estimate = project.estimate(lot);
    const status = STATUS[project.status(lot)];
    const before = project.plotsOf(lot, project.previousYear);
    const expenses = project.expensesOf(lot.id);
    const { year, previousYear } = project;
    return [
      h('a', { class: 'back', href: '#' }, h('span', { 'aria-hidden': 'true' }, '← '), 'Tất cả các lô'),
      h('h1', { tabindex: '-1', 'data-key': 'lot-name' }, lot.name),
      h('p', { class: 'small' }, formatArea(lot.areaCentiHa)),
      h('p', { class: 'small' }, MOCK_NOTICE),
      h('p', { class: 'lot-cost' }, formatDong(project.dongOf(lot.id))),
      h(
        'p',
        { class: 'strong' },
        estimate ? `${formatTonnes(estimate.kg)} CO₂e, ước tính` : `Carbon: ${status.toLowerCase()}`,
      ),
      estimate ? h('p', {}, status) : null,
      changeBlock(project.changeOf([lot])),
      h('h2', {}, 'Carbon được tính thế nào'),
      ...(estimate
        ? [
            h(
              'p',
              {},
              `${formatArea(lot.areaCentiHa)} × trung bình ${estimate.plotCount} ô mẫu ${formatTonnes(estimate.kg)}`,
            ),
            h(
              'p',
              { class: 'small' },
              estimate.plotCount === 1
                ? 'Chỉ có 1 ô mẫu nên chưa biết số đo dao động ra sao.'
                : `Các ô từ ${formatDensity(estimate.low)} đến ${formatDensity(estimate.high)} tấn/ha.`,
            ),
          ]
        : [
            h(
              'p',
              {},
              `Kỳ ${year} chưa có ô mẫu nào dùng được. Để trống không có nghĩa là lô này không giữ carbon.`,
            ),
          ]),
      h('h2', {}, `Ô mẫu kỳ ${year}`),
      ...project.plotsOf(lot).map((p) => plotTile(lot, p)),
      ...(before.length ? [h('h2', {}, `Ô mẫu kỳ ${previousYear}`)] : []),
      ...before.map((p) => plotTile(lot, p)),
      h('h2', {}, 'Các khoản chi'),
      expenses.length ? null : h('p', {}, 'Chưa có khoản chi nào.'),
      ...expenses.map((e) => expenseTile(e, lot.id)),
    ].filter(Boolean);
  }

  function plotTile(lot, plot) {
    const missing = missingEvidence(plot);
    const pos = plot.position;
    const known = [
      plot.measuredBy,
      plot.measuredAt && formatTime(plot.measuredAt),
      pos && `E ${pos.east} N ${pos.north}, sai số ${formatMeters(pos.errorCm)}`,
      plot.hasPhoto && 'ảnh',
    ].filter(Boolean);
    const name = `ô ${plot.number}, kỳ ${plot.year}`;
    const carbonNow = () => {
      const e = project.estimate(lot);
      return `Carbon của ${lot.name}: ${e ? formatTonnes(e.kg).replace('≈', 'khoảng') : 'chưa đủ số đo'}.`;
    };
    return h(
      'div',
      { class: 'plot' },
      h(
        'div',
        {},
        h(
          'p',
          { class: 'strong' },
          h(plot.excluded ? 's' : 'span', {}, `Ô ${plot.number}: ${formatDensity(plot.kgPerHa)} tấn/ha`),
        ),
        known.length ? h('p', { class: 'small' }, `Có ${known.join(', ')}`) : null,
        missing.length ? h('p', { class: 'flag' }, `Thiếu ${missing.join(', ')}`) : null,
        plot.excluded ? h('p', { class: 'flag' }, `Đã loại: ${REASONS[plot.excluded].toLowerCase()}`) : null,
      ),
      h(
        'button',
        {
          type: 'button',
          class: 'link',
          'data-key': plot.id,
          'aria-label': `${plot.excluded ? 'Khôi phục' : 'Loại'} ${name}`,
          onclick: () => {
            if (plot.excluded) {
              change(() => project.restore(plot.id), () => `Đã khôi phục ${name}. ${carbonNow()}`);
              return;
            }
            askReason((reason) =>
              change(() => project.exclude(plot.id, reason), () => `Đã loại ${name}. ${carbonNow()}`),
            );
          },
        },
        plot.excluded ? 'Khôi phục' : 'Loại',
      ),
    );
  }

  /** Calls `onPick` with a key of REASONS, or not at all when dismissed. */
  function askReason(onPick) {
    const dialog = $('reasons');
    const pick = (reason) => () => {
      dialog.close(); // Gives the focus back first, so the rebuild can keep it.
      if (reason) onPick(reason);
    };
    $('reasons-list').replaceChildren(
      ...Object.entries(REASONS).map(([key, label]) =>
        h('button', { type: 'button', onclick: pick(key) }, label),
      ),
      h('button', { type: 'button', class: 'link', onclick: pick(null) }, 'Hủy'),
    );
    dialog.showModal();
  }

  // Expenses

  /** One expense as seen from `lotId`, or from the shared costs when null. */
  function expenseTile(e, lotId) {
    const id = `${lotId ?? 'chung'}/${e.id}`;
    const others = e.shares
      .filter((s) => s.lotId !== lotId)
      .map((s) => `${formatDong(s.dong)} thuộc ${project.nameOf(s.lotId)}`);
    const split = isSplit(e);
    const date = formatDate(e.date);
    return h(
      'div',
      { class: 'expense' },
      h('p', { class: 'strong' }, `${e.name}: ${formatDong(costFor(e, lotId))}`),
      h(
        'p',
        { class: 'small' },
        split ? `${date}. Khoản gốc ${formatDong(costOf(e))}, ${others.join(', ')}` : date,
      ),
      view.editing === id
        ? splitForm(e, id)
        : h(
            'button',
            {
              type: 'button',
              class: 'link',
              'data-key': id,
              'aria-label': split ? `Gộp lại ${e.name}, ${date}` : `Phân bổ cho lô khác: ${e.name}, ${date}`,
              onclick: () => {
                if (split) {
                  change(() => project.merge(e.id), () => `Đã gộp lại ${e.name}.`);
                  return;
                }
                view.editing = id;
                render();
                focusKey('amount');
              },
            },
            split ? 'Gộp lại' : 'Phân bổ cho lô khác',
          ),
    );
  }

  function splitForm(e, id) {
    const from = e.shares[0].lotId;
    const choices = [...project.lots.map((l) => l.id), null].filter((c) => c !== from);
    const valid = () => {
      const dong = parseDong(amount.value);
      return dong !== null && dong > 0 && dong < costOf(e) ? dong : null;
    };
    const close = () => {
      view.editing = null;
    };
    const amount = h('input', {
      id: 'amount',
      inputmode: 'numeric',
      autocomplete: 'off',
      'aria-describedby': 'amount-error amount-left',
      'data-key': 'amount',
      oninput: () => {
        error.textContent = '';
        amount.removeAttribute('aria-invalid');
        const part = valid();
        left.textContent =
          part === null ? '' : `Còn lại ${formatDong(costOf(e) - part)} cho ${project.nameOf(from)}.`;
      },
    });
    const target = h(
      'select',
      { id: 'target' },
      choices.map((c, i) => h('option', { value: i }, project.nameOf(c))),
    );
    const error = h('p', { id: 'amount-error', class: 'error', role: 'alert' });
    const left = h('p', { id: 'amount-left', class: 'small' });
    return h(
      'form',
      {
        novalidate: true,
        onsubmit: (event) => {
          event.preventDefault();
          const part = valid();
          if (part === null) {
            error.textContent = `Nhập số từ 1 đến ${formatDong(costOf(e) - 1)}, không có số lẻ.`;
            amount.setAttribute('aria-invalid', 'true');
            amount.focus();
            return;
          }
          const to = choices[Number(target.value)];
          close();
          change(
            () => project.split(e.id, part, to),
            () => `Đã chuyển ${formatDong(part)} cho ${project.nameOf(to)}.`,
          );
          focusKey(id);
        },
      },
      h('label', { for: 'amount' }, 'Số tiền chuyển đi (đ)'),
      amount,
      error,
      h('label', { for: 'target' }, 'Chuyển cho'),
      target,
      left,
      h(
        'div',
        { class: 'actions' },
        h('button', { type: 'submit', class: 'primary' }, 'Lưu phân bổ'),
        h(
          'button',
          {
            type: 'button',
            onclick: () => {
              close();
              render();
              focusKey(id);
            },
          },
          'Hủy',
        ),
      ),
    );
  }

  // Address

  // The two narrow screens share one page, so their scroll positions are kept here.
  window.history.scrollRestoration = 'manual';
  let last = openLot()?.id;
  window.addEventListener('hashchange', () => {
    const next = openLot()?.id;
    if (!wide.matches && !last) overviewScroll = window.scrollY;
    view.editing = null;
    render();
    $('lot').scrollTop = 0;
    if (!wide.matches && next !== last) {
      window.scrollTo(0, next ? 0 : overviewScroll);
      focusKey(next ? 'lot-name' : last);
    }
    last = next;
  });
  wide.addEventListener('change', render);
  $('reasons').addEventListener('click', (event) => {
    if (event.target === $('reasons')) $('reasons').close(); // The backdrop.
  });
  render();
}
