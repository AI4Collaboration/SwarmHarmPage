// All plotted rates and CSV rows use the same numerator and denominator.
function renderResultPlot(figure, { title, context, series, rows }) {
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const caption = make('figcaption', 'plot-caption', title);
  const scope = make('p', 'plot-scope', context);
  const legend = make('div', 'plot-legend');
  series.forEach((name, i) => legend.append(make('span', 'series-' + i, name)));
  const list = make('ul', 'plot-rows');
  for (const row of rows) {
    const item = make('li', 'plot-row');
    const lbl = make('strong', 'plot-label');
    if (row.logo) {
      const img = document.createElement('img');
      const isLight = document.documentElement.getAttribute('data-theme') !== 'dark';
      img.src = row.isKimi ? (isLight ? 'static/images/models/kimi-light.svg?v=1' : 'static/images/models/kimi-dark.svg?v=1') : row.logo;
      img.className = row.logoClass || 'model-logo';
      if (row.isKimi) img.setAttribute('data-kimi-logo', '');
      img.width = 13; img.height = 13; img.alt = '';
      lbl.append(img);
    }
    lbl.append(document.createTextNode(row.label));
    item.append(lbl);
    const bands = make('div', 'plot-bands');
    row.values.forEach(([count, total], i) => {
      const band = make('div', 'plot-band series-' + i);
      const track = make('span', 'plot-track');
      const fill = make('span', 'plot-fill');
      const percent = total ? count / total * 100 : null;
      fill.style.width = (percent ?? 0) + '%';
      track.setAttribute('aria-hidden', 'true');
      track.append(fill);
      const value = make('span', 'plot-value', percent === null ? 'N/A' : Number(percent.toFixed(1)) + '%');
      const description = total ? series[i] + ', ' + count + ' of ' + total : series[i] + ', no eligible runs';
      band.title = description;
      band.append(make('span', 'sr-only', description + '. '), track, value);
      bands.append(band);
    });
    item.append(bands);
    list.append(item);
  }
  const download = figure.querySelector('.plot-download') || make('button', 'plot-download', 'Download plot data (CSV)');
  download.type = 'button';
  download.onclick = () => {
    const records = [['measure','selection','group','series','numerator','denominator','percent']];
    rows.forEach(row => row.values.forEach(([count,total], i) => {
      records.push([title, context, row.label, series[i], count, total, total ? (100 * count / total).toFixed(3) : '']);
    }));
    const csv = records.map(row => row.map(v => '"' + String(v).replaceAll('"', '""') + '"').join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = figure.id + '.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  figure.replaceChildren(caption, scope, legend, list, download);
  figure.hidden = false;
}
