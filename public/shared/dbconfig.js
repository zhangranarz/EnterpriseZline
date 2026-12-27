// Repository › DB Config: the parameters a repository reads from a database table, e.g.
//   MAX_COUNT = ParamUtil.getParam("SYSTEM.MAX_COUNT")  ->  SELECT PARAM_VALUE FROM APP_PARAMS WHERE PARAM_CODE = 'SYSTEM.MAX_COUNT'
// The tables are rows the user adds and removes (DB Name, DB Country, DB Table, Reference column, Value column, Java call,
// DB Parameter, DB Configured value); for the time being the page shows them as a reference table only (findParams is not used);
// DB Country is a country code (SG, VN, …) or Regional (for all countries).
// Pure functions, shared by the browser page and the Node tests.
//   parseRows(json)                  the saved rows, cleaned: [{ db, country, table, column, value, call, param, configured }]
//   stringConstants(src)             the String constants of a Java file: Map NAME and Class.NAME -> value
//   findParams(src, file, rows, code, consts)  what a .java or .xml file reads from those tables:
//       [{ kind: 'call'|'sql', key, expr, usedAs, line, row }]  (row: the index of the table row)
(function () {
  'use strict';

  const Layers = typeof module === 'object' && module.exports ? require('./layers') : window.EnterpriseZLayers;

  // Invented, for the demo repository; the user's own rows replace them (kept in the browser only).
  const DEFAULT_ROWS = [{ db: 'DEMO_DB', country: 'Regional', table: 'APP_PARAMS', column: 'PARAM_CODE', value: 'PARAM_VALUE', call: 'ParamUtil.getParam', param: 'SYSTEM.MAX_COUNT', configured: '100' }];
  const FIELDS = ['db', 'country', 'table', 'column', 'value', 'call', 'param', 'configured'];
  const REGIONAL = 'Regional';
  // 'sg' -> 'SG'; '', 'regional', 'all' -> 'Regional'.
  const countryOf = c => { const v = String(c == null ? '' : c).trim(); return !v || /^(regional|all)$/i.test(v) ? REGIONAL : v.toUpperCase(); };

  function parseRows(json) {
    let rows = json;
    if (typeof json === 'string') { try { rows = JSON.parse(json); } catch { rows = null; } }
    if (!Array.isArray(rows)) return DEFAULT_ROWS.map(r => ({ ...r }));
    return rows.filter(r => r && typeof r === 'object').map(r => Object.fromEntries(FIELDS.map(f => [f, f === 'country' ? countryOf(r[f]) : String(r[f] == null ? '' : r[f]).trim()])));
  }

  const lineOf = (text, at) => { let n = 1; for (let i = 0; i < at && i < text.length; i++) if (text.charCodeAt(i) === 10) n++; return n; };
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const unquote = s => s.replace(/\\(.)/g, '$1');
  const STRING = /^"((?:[^"\\\n]|\\.)*)"$/;

  // 'ParamUtil.getParam' -> { cls: 'ParamUtil', method: 'getParam' }; 'getParam' -> { cls: '', method: 'getParam' }.
  function callOf(text) {
    const m = /^(?:([A-Za-z_$][\w$]*)\s*\.\s*)?([A-Za-z_$][\w$]*)\s*(?:\(\s*\))?$/.exec(String(text || '').trim());
    return m ? { cls: m[1] || '', method: m[2] } : null;
  }

  function stringConstants(src) {
    const out = new Map();
    const text = String(src || '');
    const cls = (/\b(?:class|interface|enum)\s+([A-Za-z_$][\w$]*)/.exec(Layers.mask(text)) || [])[1];
    for (const m of text.matchAll(/\bString\s+([A-Za-z_$][\w$]*)\s*=\s*("(?:[^"\\\n]|\\.)*")\s*;/g)) {
      const v = unquote(m[2].slice(1, -1));
      if (!out.has(m[1])) out.set(m[1], v);
      if (cls) out.set(`${cls}.${m[1]}`, v);
    }
    return out;
  }

  // The rows that fit a file of country code ('' when the file is in no country folder): a file with no country fits every
  // row (regional code reads each country's database); a file for SG fits the SG rows, and a Regional row only when no SG
  // row is for the same table or Java call.
  const sameTarget = (a, b) => (a.table && b.table && a.table.toUpperCase() === b.table.toUpperCase()) || (callOf(a.call) && callOf(b.call) && callOf(a.call).method === callOf(b.call).method);
  function fits(row, code, rows) {
    if (!code) return true;
    const c = countryOf(row.country), own = String(code).toUpperCase();
    if (c === own) return true;
    return c === REGIONAL && !rows.some(o => countryOf(o.country) === own && sameTarget(o, row));
  }

  function findParams(src, file, rows, code = '', consts = new Map()) {
    const text = String(src || '');
    const out = [];
    const list = (rows || []).map((row, i) => ({ row, i })).filter(x => fits(x.row, code, rows || []));
    if (!list.length || !text) return out;
    const java = /\.java$/i.test(file || '');
    const masked = java ? Layers.mask(text) : text.replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, ' '));
    // Comments blanked, strings kept: for SQL in strings.
    const plain = java ? [...text].map((c, i) => (masked[i] === ' ' ? ' ' : c)).join('') : masked;
    const own = java ? stringConstants(text) : new Map();
    const valueOf = expr => {
      const e = expr.trim();
      const s = STRING.exec(e);
      if (s) return unquote(s[1]);
      if (/^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*)?$/.test(e)) return own.get(e) ?? consts.get(e) ?? null;
      return null;
    };
    // 1) The Java calls: ParamUtil.getParam("KEY"), getParam(KEY) (a static import), paramUtil.getParam(...).
    if (java) {
      const byMethod = new Map();
      for (const x of list) {
        const c = callOf(x.row.call);
        if (!c) continue;
        if (!byMethod.has(c.method)) byMethod.set(c.method, []);
        byMethod.get(c.method).push({ ...x, cls: c.cls });
      }
      for (const [method, users] of byMethod) {
        for (const m of masked.matchAll(new RegExp(`(?<![\\w$])${escRe(method)}\\s*\\(`, 'g'))) {
          const before = masked.slice(0, m.index).replace(/\s+$/, '');
          const qual = /([A-Za-z_$][\w$]*)\s*\.$/.exec(before);
          // A declaration (a type before the name), not a call.
          if (!before.endsWith('.') && /[\w$>\]]$/.test(before) && !/(?:^|[^\w$])(?:return|throw|else|case|yield)$/.test(before)) continue;
          const open = m.index + m[0].length - 1;
          let depth = 0, end = open, cut = -1;
          for (let j = open; j < masked.length; j++) {
            const ch = masked[j];
            if ('([{'.includes(ch)) depth++;
            else if (')]}'.includes(ch) && --depth === 0) { end = j; break; }
            else if (ch === ',' && depth === 1 && cut < 0) cut = j;
          }
          const expr = text.slice(open + 1, cut < 0 ? end : cut).trim();
          const stmt = masked.slice(Math.max(masked.lastIndexOf(';', m.index), masked.lastIndexOf('{', m.index), masked.lastIndexOf('}', m.index)) + 1, m.index);
          const usedAs = (/([A-Za-z_$][\w$]*)\s*=(?!=)/.exec(stmt) || [])[1] || '';
          const key = valueOf(expr);
          for (const u of users) {
            // ParamUtil.getParam: another class's getParam is not it (a variable, lower case, may be).
            if (u.cls && qual && /^[A-Z]/.test(qual[1]) && qual[1] !== u.cls) continue;
            out.push({ kind: 'call', key: key == null ? '' : key, expr, usedAs, line: lineOf(text, m.index), row: u.i, by: `${qual ? qual[1] + '.' : ''}${method}()` });
          }
        }
      }
    }
    // 2) The SQL that reads the table, in Java strings or mapper XML: the key when it is written there.
    const byTable = new Map();
    for (const x of list) if (x.row.table) { const t = x.row.table.toUpperCase(); if (!byTable.has(t)) byTable.set(t, []); byTable.get(t).push(x); }
    for (const [table, users] of byTable) {
      for (const m of plain.matchAll(new RegExp(`\\b(?:from|join|update|into)\\s+(?:[A-Za-z_][\\w$]*\\.)?${escRe(table)}(?![\\w$])`, 'gi'))) {
        const after = plain.slice(m.index, m.index + 400);
        for (const u of users) {
          const col = u.row.column ? new RegExp(`(?<![\\w$])${escRe(u.row.column)}\\s*=\\s*(?:'([^'\\n]*)'|(\\?|#\\{[^}\\n]*\\}|:[A-Za-z_]\\w*))`, 'i').exec(after) : null;
          out.push({ kind: 'sql', key: col && col[1] != null ? col[1] : '', expr: col ? (col[2] ? `${u.row.column} = ${col[2]}` : `${u.row.column} = '${col[1]}'`) : '', usedAs: '', line: lineOf(text, m.index), row: u.i, by: 'SQL' });
        }
      }
    }
    return out;
  }

  const api = { DEFAULT_ROWS, FIELDS, REGIONAL, countryOf, parseRows, callOf, stringConstants, findParams };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else window.EnterpriseZDbConfig = api;
})();
