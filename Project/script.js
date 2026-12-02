const CDN_BASE = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.14.0/';
const DB_SCRIPT_URL = 'hotel_rezervari.sql';

const TABLES = [
  {
    name: 'TIP_CAMERA', label: 'Tipuri de cameră', pk: 'id_tip',
    columns: [
      { name: 'id_tip', label: 'ID', type: 'number', auto: true },
      { name: 'denumire', label: 'Denumire', type: 'text', required: true },
      { name: 'pret_noapte', label: 'Preț / noapte (lei)', type: 'number', required: true, money: true }
    ]
  },
  {
    name: 'CAMERA', label: 'Camere', pk: 'id_camera',
    columns: [
      { name: 'id_camera', label: 'ID', type: 'number', auto: true },
      { name: 'numar_camera', label: 'Număr cameră', type: 'number', required: true },
      { name: 'id_tip', label: 'Tip cameră', type: 'number', required: true,
        fk: { table: 'TIP_CAMERA', valueCol: 'id_tip', labelCol: 'denumire' } },
      { name: 'disponibila', label: 'Disponibilă', type: 'checkbox', default: 1 }
    ]
  },
  {
    name: 'CLIENT', label: 'Clienți', pk: 'id_client',
    columns: [
      { name: 'id_client', label: 'ID', type: 'number', auto: true },
      { name: 'nume', label: 'Nume', type: 'text', required: true },
      { name: 'telefon', label: 'Telefon', type: 'text', required: true },
      { name: 'email', label: 'Email', type: 'text', required: false }
    ]
  },
  {
    name: 'REZERVARE', label: 'Rezervări', pk: 'id_rezervare',
    columns: [
      { name: 'id_rezervare', label: 'ID', type: 'number', auto: true },
      { name: 'data_checkin', label: 'Data check-in', type: 'date', required: true },
      { name: 'id_camera', label: 'Cameră', type: 'number', required: true,
        fk: { table: 'CAMERA', valueCol: 'id_camera', labelCol: 'numar_camera' } },
      { name: 'id_client', label: 'Client', type: 'number', required: true,
        fk: { table: 'CLIENT', valueCol: 'id_client', labelCol: 'nume' } },
      { name: 'data_checkout', label: 'Data check-out', type: 'date', required: false }
    ]
  },
  {
    name: 'PLATA', label: 'Plăți', pk: 'id_plata',
    columns: [
      { name: 'id_plata', label: 'ID', type: 'number', auto: true },
      { name: 'suma', label: 'Sumă (lei)', type: 'number', required: true, money: true },
      { name: 'id_rezervare', label: 'Rezervare', type: 'number', required: true,
        fk: { table: 'REZERVARE', valueCol: 'id_rezervare', labelCol: 'data_checkin' } },
      { name: 'metoda_plata', label: 'Metodă plată', type: 'select', options: ['numerar', 'card', 'transfer'], required: true }
    ]
  }
];

let SQLLib = null;
let db = null;
let currentTab = 'TIP_CAMERA';
let databaseScript = null;
const editingId = {};

function tableConfig(name) {
  return TABLES.find(t => t.name === name);
}

async function loadDatabaseScript() {
  if (databaseScript !== null) return databaseScript;
  const response = await fetch(DB_SCRIPT_URL);
  if (!response.ok) {
    throw new Error(`Nu am putut încărca ${DB_SCRIPT_URL} (cod ${response.status}). Verifică dacă fișierul e în același folder cu index.html.`);
  }
  databaseScript = await response.text();
  return databaseScript;
}

async function initDb() {
  db = new SQLLib.Database();
  const script = await loadDatabaseScript();
  db.run(script);
}

async function resetDb() {
  await initDb();
  TABLES.forEach(t => { editingId[t.name] = null; });
  renderTab(currentTab);
  showGlobalMessage('Baza de date a fost reinițializată la starea din finalul laboratorului 3.');
}

function selectAll(name) {
  const res = db.exec(`SELECT * FROM ${name};`);
  return res[0] || { columns: [], values: [] };
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showGlobalMessage(text) {
  const el = document.getElementById('global-message');
  el.textContent = text;
  setTimeout(() => { if (el.textContent === text) el.textContent = ''; }, 4000);
}

function formatCell(col, val) {
  if (val === null) return '<span class="null">NULL</span>';
  if (col.money) return Number(val).toFixed(2);
  if (col.type === 'checkbox') return val == 1 ? 'da' : 'nu';
  return escapeHtml(val);
}

function buildDataTableHTML(config) {
  const data = selectAll(config.name);
  if (data.values.length === 0) {
    return '<p class="empty">Tabelul nu conține nicio înregistrare.</p>';
  }
  const head = '<tr>' + config.columns.map(c => `<th>${c.label}</th>`).join('') + '<th>Acțiuni</th></tr>';
  const rows = data.values.map(row => {
    const cells = config.columns.map((c, i) => `<td>${formatCell(c, row[i])}</td>`).join('');
    const id = row[0];
    return `<tr>${cells}<td class="actions">
      <button type="button" class="btn-small" data-action="edit" data-id="${id}">Editează</button>
      <button type="button" class="btn-small btn-danger" data-action="delete" data-id="${id}">Șterge</button>
    </td></tr>`;
  }).join('');
  return `<table class="data-table"><thead>${head}</thead><tbody>${rows}</tbody></table>`;
}

function inputHTML(config, col, value) {
  const id = `f-${config.name}-${col.name}`;
  const val = (value === undefined || value === null) ? '' : value;

  if (col.fk) {
    let rows = [];
    try {
      const res = db.exec(`SELECT ${col.fk.valueCol}, ${col.fk.labelCol} FROM ${col.fk.table} ORDER BY ${col.fk.valueCol};`);
      rows = res[0] ? res[0].values : [];
    } catch (e) {
      rows = [];
    }
    const opts = rows.map(r =>
      `<option value="${r[0]}" ${String(r[0]) === String(val) ? 'selected' : ''}>${r[0]} (${escapeHtml(r[1])})</option>`
    ).join('');
    return `<select id="${id}" name="${col.name}">${opts}</select>`;
  }

  if (col.type === 'select') {
    const opts = col.options.map(o =>
      `<option value="${o}" ${o === val ? 'selected' : ''}>${o}</option>`
    ).join('');
    return `<select id="${id}" name="${col.name}">${opts}</select>`;
  }

  if (col.type === 'checkbox') {
    const effective = val === '' ? col.default : val;
    const checked = effective == 1 ? 'checked' : '';
    return `<input type="checkbox" id="${id}" name="${col.name}" ${checked}>`;
  }

  const step = col.money ? ' step="0.01"' : '';
  const req = col.required ? ' required' : '';
  return `<input type="${col.type}" id="${id}" name="${col.name}" value="${escapeHtml(val)}"${step}${req}>`;
}

function buildFormHTML(config) {
  const fields = config.columns
    .filter(c => !c.auto)
    .map(c => `<label for="f-${config.name}-${c.name}">${c.label}</label>${inputHTML(config, c, '')}`)
    .join('');
  return `
  <form id="form-${config.name}" class="data-form">
    <h3 id="form-title-${config.name}">Adaugă în ${config.label.toLowerCase()}</h3>
    ${fields}
    <div class="form-actions">
      <button type="submit">Adaugă</button>
      <button type="button" class="btn-secondary" id="cancel-${config.name}" style="display:none">Renunță</button>
    </div>
    <p class="form-message" id="msg-${config.name}"></p>
  </form>`;
}

function renderDataTab(config) {
  const app = document.getElementById('app');
  app.innerHTML = `
    <section class="panel">
      <h2>${config.label}</h2>
      <div class="table-wrap">${buildDataTableHTML(config)}</div>
    </section>
    <section class="panel">
      ${buildFormHTML(config)}
    </section>`;
  attachDataTabEvents(config);
}

function attachDataTabEvents(config) {
  const tableWrap = document.querySelector('.table-wrap');
  tableWrap.addEventListener('click', e => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = btn.dataset.id;
    if (btn.dataset.action === 'delete') {
      handleDelete(config, id);
    } else if (btn.dataset.action === 'edit') {
      handleEditStart(config, id);
    }
  });

  const form = document.getElementById(`form-${config.name}`);
  form.addEventListener('submit', e => {
    e.preventDefault();
    handleFormSubmit(config);
  });

  document.getElementById(`cancel-${config.name}`).addEventListener('click', () => {
    editingId[config.name] = null;
    renderDataTab(config);
  });
}

function handleDelete(config, id) {
  const ok = confirm(`Ștergi înregistrarea cu ${config.pk} = ${id}?`);
  if (!ok) return;
  try {
    db.run(`DELETE FROM ${config.name} WHERE ${config.pk} = ?;`, [id]);
    renderDataTab(config);
    showFormMessage(config, 'Înregistrarea a fost ștearsă.', false);
  } catch (err) {
    renderDataTab(config);
    showFormMessage(config, 'SGBD a respins ștergerea: ' + err.message, true);
  }
}

function handleEditStart(config, id) {
  const data = selectAll(config.name);
  const rowIndex = data.values.findIndex(r => String(r[0]) === String(id));
  if (rowIndex === -1) return;
  const row = data.values[rowIndex];

  editingId[config.name] = id;
  config.columns.forEach((c, i) => {
    if (c.auto) return;
    const el = document.getElementById(`f-${config.name}-${c.name}`);
    if (!el) return;
    if (c.type === 'checkbox') {
      el.checked = row[i] == 1;
    } else {
      el.value = row[i] === null ? '' : row[i];
    }
  });

  document.getElementById(`form-title-${config.name}`).textContent = `Editează înregistrarea ${config.pk} = ${id}`;
  const form = document.getElementById(`form-${config.name}`);
  form.querySelector('button[type="submit"]').textContent = 'Salvează modificarea';
  document.getElementById(`cancel-${config.name}`).style.display = 'inline-block';
}

function handleFormSubmit(config) {
  const cols = config.columns.filter(c => !c.auto);
  const values = [];
  const setClauses = [];

  cols.forEach(c => {
    const el = document.getElementById(`f-${config.name}-${c.name}`);
    let v;
    if (c.type === 'checkbox') {
      v = el.checked ? 1 : 0;
    } else if (c.type === 'number' || c.money || c.fk) {
      v = el.value === '' ? null : Number(el.value);
    } else {
      v = el.value.trim() === '' ? null : el.value.trim();
    }
    values.push(v);
    setClauses.push(`${c.name} = ?`);
  });

  const id = editingId[config.name];
  try {
    if (id) {
      const sql = `UPDATE ${config.name} SET ${setClauses.join(', ')} WHERE ${config.pk} = ?;`;
      db.run(sql, [...values, id]);
      editingId[config.name] = null;
      renderDataTab(config);
      showFormMessage(config, 'Modificarea a fost salvată.', false);
    } else {
      const names = cols.map(c => c.name).join(', ');
      const qs = cols.map(() => '?').join(', ');
      const sql = `INSERT INTO ${config.name} (${names}) VALUES (${qs});`;
      db.run(sql, values);
      renderDataTab(config);
      showFormMessage(config, 'Înregistrarea a fost adăugată.', false);
    }
  } catch (err) {
    showFormMessage(config, 'SGBD a respins operația: ' + err.message, true);
  }
}

function showFormMessage(config, text, isError) {
  const msg = document.getElementById(`msg-${config.name}`);
  if (!msg) return;
  msg.textContent = text;
  msg.className = 'form-message' + (isError ? ' error' : ' success');
}

function renderTab(tab) {
  currentTab = tab;
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  const config = tableConfig(tab);
  if (config) {
    renderDataTab(config);
  }
}

document.getElementById('tabs').addEventListener('click', e => {
  const btn = e.target.closest('.tab-btn');
  if (!btn) return;
  renderTab(btn.dataset.tab);
});

document.getElementById('reset-db').addEventListener('click', () => {
  if (SQLLib) resetDb();
});

function startApp() {
  if (typeof initSqlJs === 'undefined') {
    document.getElementById('status').textContent =
      'Nu s-a putut încărca librăria sql.js. Verifică conexiunea la internet.';
    return;
  }
  initSqlJs({ locateFile: f => CDN_BASE + f })
    .then(async SQL => {
      SQLLib = SQL;
      await initDb();
      renderTab(currentTab);
    })
    .catch(err => {
      document.getElementById('app').innerHTML =
        `<p class="error">Eroare la inițializarea bazei de date: ${escapeHtml(err.message)}</p>`;
    });
}

if (location.protocol === 'file:') {
  document.getElementById('status').innerHTML =
    'Pagina a fost deschisă direct din fișier (adresa începe cu file://), iar browserul nu permite în acest mod citirea fișierului hotel_rezervari.sql din același folder.' +
    '<br><br>Trebuie rulat printr-un server local. Din folderul cu cele 4 fișiere, rulează în terminal:' +
    '<br><code>python -m http.server 8000</code>' +
    '<br>apoi deschide <code>http://localhost:8000</code> în browser.';
} else {
  startApp();
}