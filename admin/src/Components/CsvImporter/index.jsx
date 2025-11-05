import React, { useState } from 'react';

// Very small CSV parser that handles quoted values and commas inside quotes.
function parseCSV(text) {
  const rows = [];
  let current = '';
  let row = [];
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i+1] === '"') { // escaped quote
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      row.push(current);
      current = '';
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (current !== '' || row.length) {
        row.push(current);
        rows.push(row);
        row = [];
        current = '';
      }
      // handle CRLF by skipping if next is LF
      if (ch === '\r' && text[i+1] === '\n') i++;
    } else {
      current += ch;
    }
  }
  if (current !== '' || row.length) {
    row.push(current);
    rows.push(row);
  }
  return rows;
}

export default function CsvImporter({ open, onClose, categories = [], onImport }) {
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState([]);
  const [rows, setRows] = useState([]);
  const [mapping, setMapping] = useState({});
  const [errors, setErrors] = useState([]);

  if (!open) return null;

  const fields = ['name','price','stock','sales','dateAdded','category','description','status','image'];

  const handleFile = (file) => {
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target.result;
      const parsed = parseCSV(text);
      if (parsed.length === 0) return;
      const hdrs = parsed[0].map(h => h.trim());
      const body = parsed.slice(1).map(r => r.map(cell => cell.trim()));
      setHeaders(hdrs);
      setRows(body);
      // reset mapping
      const map = {};
      hdrs.forEach(h => { map[h] = ''; });
      setMapping(map);
      setErrors([]);
    };
    reader.readAsText(file);
  };

  const validateRow = (obj) => {
    const rowErrors = [];
    if (!obj.name || obj.name.trim().length < 2) rowErrors.push('name');
    const price = parseFloat(obj.price);
    if (isNaN(price) || price < 0) rowErrors.push('price');
    const stock = parseInt(obj.stock);
    if (isNaN(stock) || stock < 0) rowErrors.push('stock');
    if (!obj.category || obj.category.trim() === '') rowErrors.push('category');
    return rowErrors;
  };

  const prepareImport = () => {
    const errs = [];
    const valid = [];
    const mapped = rows.map((r, idx) => {
      const obj = {};
      headers.forEach((h, i) => {
        const field = mapping[h];
        if (field) obj[field] = r[i] ?? '';
      });
      return { obj, rowIndex: idx };
    });

    mapped.forEach(({obj, rowIndex}) => {
      const rowErrs = validateRow(obj);
      if (rowErrs.length) {
        errs.push({ row: rowIndex + 2, errors: rowErrs }); // +2 to account for header and 1-based
      } else {
        // normalize types
        obj.price = parseFloat(obj.price || 0);
        obj.stock = parseInt(obj.stock || 0);
        obj.sales = parseInt(obj.sales || 0) || 0;
        if (!obj.dateAdded) obj.dateAdded = new Date().toISOString().split('T')[0];
        obj.status = obj.status || 'active';
        valid.push(obj);
      }
    });

    setErrors(errs);
    return { valid, errs };
  };

  const applyImport = () => {
    const { valid, errs } = prepareImport();
    if (errs.length) return;
    // assign temporary ids
    const withIds = valid.map(v => ({ ...v, id: Date.now() + Math.floor(Math.random() * 10000) }));
    onImport(withIds);
    // clear
    setFileName(''); setHeaders([]); setRows([]); setMapping({}); setErrors([]);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 w-full max-w-3xl shadow-2xl border border-slate-200 dark:border-slate-700">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Import Products CSV</h3>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-300">Close</button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Choose CSV file</label>
            <input type="file" accept=".csv,text/csv" onChange={(e) => handleFile(e.target.files[0])} className="mt-2" />
            {fileName && <div className="text-sm text-slate-600 mt-2">Loaded: {fileName} — {rows.length} rows</div>}
          </div>

          {headers.length > 0 && (
            <div>
              <div className="text-sm text-slate-700 dark:text-slate-300 mb-2">Map CSV columns to product fields (leave blank to ignore column)</div>
              <div className="grid grid-cols-1 gap-2">
                {headers.map(h => (
                  <div key={h} className="flex items-center gap-2">
                    <div className="w-40 text-sm text-slate-700 dark:text-slate-300">{h}</div>
                    <select value={mapping[h] || ''} onChange={(e) => setMapping(prev => ({ ...prev, [h]: e.target.value }))} className="flex-1 rounded-xl border px-3 py-2 bg-white dark:bg-slate-700">
                      <option value="">(ignore)</option>
                      {fields.map(f => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </div>
                ))}
              </div>

              <div className="mt-4">
                <div className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Preview</div>
                <div className="max-h-48 overflow-auto border rounded-md">
                  <table className="min-w-full text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-700">
                      <tr>
                        <th className="px-3 py-2 text-left">#</th>
                        {headers.map(h => <th key={h} className="px-3 py-2 text-left">{h}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.slice(0,8).map((r, i) => (
                        <tr key={i} className="odd:bg-white even:bg-slate-50 dark:odd:bg-slate-800 dark:even:bg-slate-700">
                          <td className="px-3 py-2 align-top">{i+1}</td>
                          {headers.map((h, j) => <td key={j} className="px-3 py-2 align-top break-words">{r[j]}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="mt-4">
                <button onClick={() => { const res = prepareImport(); if (res.errs.length) window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="px-4 py-2 rounded-xl bg-amber-50">Validate</button>
                <button onClick={applyImport} className="ml-2 px-4 py-2 rounded-xl bg-emerald-600 text-white">Import Valid Rows</button>
              </div>

              {errors.length > 0 && (
                <div className="mt-4 text-sm text-red-600">
                  <div>Found {errors.length} invalid rows:</div>
                  <ul className="list-disc ml-5 mt-2">
                    {errors.map((e, i) => (
                      <li key={i}>Row {e.row}: invalid fields ({e.errors.join(', ')})</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
