// The Enterprise layers (Repository › Results › Layers): what a Java class of each usual folder is and does,
// read from its text without compiling it. A heuristic reader, not a Java parser: it finds the class, its
// fields, methods and constructors, what it uses, and for each layer the facts worth listing.
//   javaClass(src)   the class: { pkg, name, kind, line, annotations, extends, implements, fields, methods, ctors, constants, uses, injects }
//   mapperXml(src)   a MyBatis mapper: { namespace, statements: [{ kind, id, line, tables }] }
//   httpCalls(src)   outbound calls: { calls: [{ text, line }], urls: [{ text, line }], keys: [{ text, line }] }
//   configOf(info)   @Bean methods and settings: { beans: [{ name, type, line }], keys: [{ text, line }] }
//   sqlTables(sql)   the tables named in SQL
//   templateOf(src, file)  a FreeMarker (.ftl) or Velocity (.vm) template: { kind, variables, includes, macros }, each [{ text, line }]
(function () {
  'use strict';

  // The text with comments blanked and the inside of strings and chars replaced by _ (same length, same lines),
  // so that braces, parentheses and keywords can be counted safely; values are then read from the real text.
  function mask(src) {
    const n = src.length;
    let out = '';
    let i = 0;
    while (i < n) {
      const c = src[i], d = src[i + 1];
      if (c === '/' && d === '/') {
        let e = src.indexOf('\n', i);
        if (e < 0) e = n;
        out += ' '.repeat(e - i);
        i = e;
      } else if (c === '/' && d === '*') {
        let e = src.indexOf('*/', i + 2);
        e = e < 0 ? n : e + 2;
        out += src.slice(i, e).replace(/[^\n]/g, ' ');
        i = e;
      } else if (src.startsWith('"""', i)) {
        let e = src.indexOf('"""', i + 3);
        if (e < 0) { out += src.slice(i).replace(/[^\n]/g, '_'); break; }
        out += '"""' + src.slice(i + 3, e).replace(/[^\n]/g, '_') + '"""';
        i = e + 3;
      } else if (c === '"' || c === "'") {
        let j = i + 1;
        while (j < n && src[j] !== c && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
        j = Math.min(j, n);
        out += c + '_'.repeat(j - i - 1) + (j < n ? src[j] : '');
        i = j + 1;
      } else {
        out += c;
        i++;
      }
    }
    return out.slice(0, n);
  }

  const lineOf = (text, at) => { let n = 1; for (let i = 0; i < at && i < text.length; i++) if (text.charCodeAt(i) === 10) n++; return n; };
  // The index of the bracket that closes the one at i (masked text), or the end.
  function closing(m, i, open = '{', close = '}') {
    let depth = 0;
    for (let j = i; j < m.length; j++) {
      if (m[j] === open) depth++;
      else if (m[j] === close && --depth === 0) return j;
    }
    return m.length - 1;
  }
  // Splits at the commas not inside <>, (), [] or {}.
  function splitTop(text) {
    const out = [];
    let depth = 0, from = 0;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if ('<([{'.includes(c)) depth++;
      else if ('>)]}'.includes(c)) depth--;
      else if (c === ',' && depth === 0) { out.push(text.slice(from, i)); from = i + 1; }
    }
    out.push(text.slice(from));
    return out.map(s => s.trim()).filter(Boolean);
  }
  const ANNOTATION = /^\s*@([\w.]+)\s*/;
  // The annotations at the start of a declaration: [{ name, args (real text), at }] and where the rest starts.
  function leadingAnnotations(m, src, from, to) {
    const list = [];
    let i = from;
    for (;;) {
      const a = ANNOTATION.exec(m.slice(i, to));
      if (!a || m.slice(i, to).trimStart()[0] !== '@' || /^@interface\b/.test(m.slice(i, to).trimStart())) break;
      let end = i + a[0].length;
      let args = '';
      if (m[end] === '(') {
        const c = closing(m, end, '(', ')');
        args = src.slice(end + 1, c);
        end = c + 1;
      }
      list.push({ name: a[1].split('.').pop(), args: args.replace(/\s+/g, ' ').trim(), at: i + m.slice(i).search(/@/) });
      i = end;
    }
    return { list, rest: i };
  }
  const MODIFIERS = /^(?:\s*\b(?:public|protected|private|abstract|static|final|default|synchronized|native|transient|volatile|strictfp|sealed|non-sealed)\b)*/;
  const simpleType = t => String(t || '').replace(/<[\s\S]*$/, '').replace(/\[\]/g, '').trim().split('.').pop();
  const typeText = t => String(t || '').replace(/\s+/g, ' ').replace(/\s*([<>,])\s*/g, (x, c) => (c === ',' ? ', ' : c)).trim();

  // A parameter list "(@PathVariable("id") String id, Foo foo)": [{ type, name, annotations }].
  function params(m, src, from, to) {
    return splitTop(m.slice(from, to)).map(piece => {
      const at = m.indexOf(piece, from);
      const ann = leadingAnnotations(m, src, at, at + piece.length);
      const rest = m.slice(ann.rest, at + piece.length).replace(/\bfinal\b/, '').trim();
      const name = (rest.match(/(\w+)\s*$/) || [])[1] || '';
      return { type: typeText(rest.slice(0, rest.length - name.length)), name, annotations: ann.list };
    }).filter(p => p.name);
  }

  // The class of a Java file (the first type in it), with its members. null when there is none.
  function javaClass(src) {
    src = String(src || '');
    const m = mask(src);
    const pkg = (m.match(/^\s*package\s+([\w.]+)\s*;/m) || [])[1] || '';
    const rx = /\b(class|interface|enum|record|@interface)\s+(\w+)/g;
    let t;
    while ((t = rx.exec(m))) {
      // Not inside parentheses or braces: the outer type.
      const before = m.slice(0, t.index);
      if ((before.match(/\{/g) || []).length === (before.match(/\}/g) || []).length) break;
    }
    if (!t) return null;
    const kind = t[1] === '@interface' ? 'annotation' : t[1];
    // The annotations before it: from the end of the previous statement.
    const stmt = Math.max(m.lastIndexOf(';', t.index), m.lastIndexOf('}', t.index)) + 1;
    const ann = leadingAnnotations(m, src, stmt, t.index);
    let open = t.index + t[0].length;
    if (kind === 'record' && m.slice(open).trimStart()[0] === '(') open = closing(m, m.indexOf('(', open), '(', ')') + 1;
    const brace = m.indexOf('{', open);
    if (brace < 0) return null;
    const head = m.slice(open, brace);
    const ext = (head.match(/\bextends\s+([\s\S]*?)(?=\bimplements\b|$)/) || [])[1];
    const impl = (head.match(/\bimplements\s+([\s\S]*)$/) || [])[1];
    const info = {
      pkg, name: t[2], kind, line: lineOf(src, t.index), annotations: ann.list,
      extends: ext ? splitTop(ext).map(typeText) : [], implements: impl ? splitTop(impl).map(typeText) : [],
      fields: [], methods: [], ctors: [], constants: [], uses: [], injects: [],
    };
    if (kind === 'record') {
      const p = m.indexOf('(', t.index + t[0].length);
      info.fields = params(m, src, p + 1, closing(m, p, '(', ')')).map(x => ({ name: x.name, type: x.type, annotations: x.annotations, static: false, final: true, line: info.line }));
    }
    const end = closing(m, brace);
    let i = brace + 1;
    // An enum's constants come first, up to the first ; at this level.
    if (kind === 'enum') {
      let j = i, depth = 0;
      for (; j < end; j++) {
        if ('({'.includes(m[j])) depth++;
        else if (')}'.includes(m[j])) depth--;
        else if (m[j] === ';' && depth === 0) break;
      }
      let at = i;
      for (const piece of splitTop(m.slice(i, j))) {
        const p = m.indexOf(piece, at);
        at = p + piece.length;
        const a = leadingAnnotations(m, src, p, p + piece.length);
        const name = (m.slice(a.rest, p + piece.length).match(/^\s*(\w+)/) || [])[1];
        if (!name) continue;
        const args = m.slice(a.rest, p + piece.length).indexOf('(');
        const value = args >= 0 ? src.slice(a.rest + args + 1, closing(m, a.rest + args, '(', ')')).replace(/\s+/g, ' ').trim() : '';
        info.constants.push({ name, value, line: lineOf(src, p + piece.search(/\w/)) });
      }
      i = j + 1;
    }
    // The members: each ends with ; or a { … } body at this level.
    let from = i;
    while (i < end) {
      const c = m[i];
      if (c === '{') {
        const head2 = m.slice(from, i);
        const close = closing(m, i);
        // A field's initializer ({1, 2}, an anonymous class, a lambda): part of the statement.
        if (/=/.test(head2.replace(/\([^()]*\)/g, ''))) { i = close + 1; continue; }
        member(m, src, from, i, true, info);
        i = close + 1;
        from = i;
      } else if (c === ';') {
        member(m, src, from, i, false, info);
        from = ++i;
      } else {
        i++;
      }
    }
    // What it uses: the beans Spring gives it (see injectionsOf), each type once.
    info.injects = injectionsOf(info);
    info.uses = [...new Set(info.injects.map(x => x.type))];
    return info;
  }

  // The beans a class is given, as Spring does it: [{ type, many, qualifier, name, via, line }].
  //   constructor: the parameters of the constructor Spring calls: the one marked @Autowired (or @Inject), else the only one,
  //                else none when there is one without parameters (Spring calls that one), else the one with the most;
  //   field:       a field marked @Autowired, @Inject or @Resource, or a final one with no value (set by the constructor, also
  //                Lombok's @RequiredArgsConstructor), not one the constructor above already covers; not static, not @Value;
  //   setter:      the parameters of a method marked @Autowired, @Inject or @Resource.
  // type: the simple name, also inside List<X>, Set<X>, Collection<X>, Map<K, X>, X[] (many: every bean of the type),
  // Optional<X>, ObjectProvider<X>, ObjectFactory<X>, Provider<X>. qualifier: the expression of @Qualifier(…), @Named(…) or
  // @Resource(name = …) as written ('' when none); name: the field's or parameter's name (Spring's last way to choose a bean).
  // Plain Java types (String, Integer, …, Logger) are left out.
  const INJECT = /^(Autowired|Inject|Resource)$/;
  const PLAIN = /^(String|Integer|Long|Boolean|Double|Float|Short|Byte|Character|BigDecimal|BigInteger|Number|Object|List|Map|Set|Collection|Iterable|Optional|Logger|Log|Class|Date|LocalDate|LocalDateTime|Instant|Duration)$/;
  const MANY = /^(List|Set|Collection|Iterable|Map|SortedSet|SortedMap|LinkedList|ArrayList|HashMap|LinkedHashMap)$/;
  const WRAPS = /^(Optional|ObjectProvider|ObjectFactory|Provider)$/;
  function injectedType(text) {
    let t = typeText(text), many = false;
    for (let k = 0; k < 4; k++) {
      if (/\[\]$/.test(t)) { many = true; t = t.replace(/\s*\[\]$/, ''); continue; }
      const g = t.match(/^([\w.$]+)\s*<([\s\S]*)>$/);
      if (!g) break;
      const outer = g[1].split('.').pop();
      if (!MANY.test(outer) && !WRAPS.test(outer)) break;
      if (MANY.test(outer)) many = true;
      const args = splitTop(g[2]);
      t = (args[args.length - 1] || '').replace(/^\?\s*extends\s+/, '');
    }
    return { type: simpleType(t), many };
  }
  const annArg = (args, key) => {
    const parts = splitTop(String(args || ''));
    const named = parts.map(p => p.match(new RegExp('^' + key + '\\s*=\\s*([\\s\\S]+)$'))).find(Boolean);
    return (named ? named[1] : key === 'value' ? parts.find(p => !/^\w+\s*=/.test(p)) : '') || '';
  };
  function qualifierOf(annotations) {
    for (const a of annotations) {
      const q = a.name === 'Qualifier' || a.name === 'Named' ? annArg(a.args, 'value') : a.name === 'Resource' ? annArg(a.args, 'name') : '';
      if (q) return q.trim();
    }
    return '';
  }
  function springCtor(ctors) {
    const live = ctors.filter(c => !c.static);
    const marked = live.find(c => c.annotations.some(a => INJECT.test(a.name)));
    if (marked) return marked;
    if (live.length === 1) return live[0];
    if (!live.length || live.some(c => !c.params.length)) return null;
    return live.reduce((a, b) => (b.params.length > a.params.length ? b : a));
  }
  function injectionsOf(info) {
    if (info.kind !== 'class') return [];
    const out = [];
    const add = (typeText2, annotations, name, via, line, also = []) => {
      const { type, many } = injectedType(typeText2);
      if (!/^[A-Z]/.test(type) || PLAIN.test(type)) return;
      out.push({ type, many, qualifier: qualifierOf([...annotations, ...also]), name, via, line });
    };
    const ctor = springCtor(info.ctors);
    if (ctor) for (const p of ctor.params) add(p.type, p.annotations, p.name, 'constructor', ctor.line);
    const byCtor = new Set(ctor ? ctor.params.flatMap(p => [p.name, simpleType(p.type)]) : []);
    for (const f of info.fields) {
      if (f.static || f.annotations.some(a => a.name === 'Value')) continue;
      const marked = f.annotations.some(a => INJECT.test(a.name));
      if (!marked && !(f.final && !f.value)) continue;
      if (!marked && (byCtor.has(f.name) || byCtor.has(simpleType(f.type)))) continue;
      add(f.type, f.annotations, f.name, 'field', f.line);
    }
    for (const m of info.methods) {
      if (m.static || !m.annotations.some(a => INJECT.test(a.name))) continue;
      for (const p of m.params) add(p.type, p.annotations, p.name, 'setter', m.line, m.params.length === 1 ? m.annotations : []);
    }
    return out;
  }

  // One member between from and to (masked); body: it has a { … } body.
  function member(m, src, from, to, body, info) {
    const ann = leadingAnnotations(m, src, from, to);
    const text = m.slice(ann.rest, to);
    const mods = (text.match(MODIFIERS) || [''])[0];
    const rest = text.slice(mods.length);
    const flags = { static: /\bstatic\b/.test(mods) || info.kind === 'interface', final: /\bfinal\b/.test(mods) || info.kind === 'interface',
      visibility: (mods.match(/\b(public|protected|private)\b/) || [])[1] || (info.kind === 'interface' ? 'public' : '') };
    if (!rest.trim()) return;
    if (/^\s*(class|interface|enum|record|@interface)\b/.test(rest)) return;  // a type inside: not listed
    const paren = rest.indexOf('(');
    const eq = rest.replace(/\([^()]*\)/g, x => ' '.repeat(x.length)).indexOf('=');
    if (paren >= 0 && (eq < 0 || paren < eq)) {
      // A method or constructor: the name is the word before the first (.
      const at = ann.rest + mods.length + paren;
      const name = (rest.slice(0, paren).match(/(\w+)\s*$/) || [])[1];
      if (!name) return;
      const type = typeText(rest.slice(0, paren).trim().slice(0, -name.length).replace(/^<[^>]*>\s*/, ''));
      const close = closing(m, at, '(', ')');
      const p = params(m, src, at + 1, close);
      const line = lineOf(src, at - name.length);
      const flagsOf = { annotations: ann.list, static: /\bstatic\b/.test(mods), visibility: flags.visibility, abstract: !body };
      if (!type && name === info.name) info.ctors.push({ name, params: p, line, ...flagsOf });
      else if (type) info.methods.push({ name, returns: type, params: p, line, ...flagsOf });
      return;
    }
    // A field: type and name before =, its value after it.
    const decl = eq >= 0 ? rest.slice(0, eq) : rest;
    const names = splitTop(decl);
    const first = names[0] || '';
    const name = (first.match(/(\w+)\s*(\[\])?\s*$/) || [])[1];
    if (!name) return;
    const type = typeText(first.slice(0, first.lastIndexOf(name)));
    if (!type) return;
    const at = ann.rest + mods.length;
    const value = eq >= 0 ? src.slice(at + eq + 1, to).replace(/\s+/g, ' ').trim() : '';
    info.fields.push({ name, type, value, annotations: ann.list, static: flags.static, final: flags.final, visibility: flags.visibility, line: lineOf(src, at + first.lastIndexOf(name)) });
  }

  // The constants of a class: static final fields (every field of an interface) and enum constants.
  function constantsOf(info) {
    if (!info) return [];
    return [...info.constants, ...info.fields.filter(f => f.static && f.final).map(f => ({ name: f.name, value: f.value, line: f.line, type: f.type }))];
  }

  // The tables in SQL: after FROM, JOIN, INTO, UPDATE (and DELETE FROM), each once.
  const NOT_TABLE = /^(select|set|where|values|dual|lateral|unnest|on|as|the)$/i;
  function sqlTables(sql) {
    const out = [];
    const text = String(sql || '').replace(/<[^>]+>/g, ' ').replace(/#\{[^}]*\}|\$\{[^}]*\}/g, '?');
    for (const m of text.matchAll(/\b(?:from|join|into|update)\s+([A-Za-z_][\w$]*(?:\.[A-Za-z_][\w$]*)?)/gi)) {
      const t = m[1];
      if (!NOT_TABLE.test(t) && !out.some(x => x.toLowerCase() === t.toLowerCase())) out.push(t);
    }
    // FROM a, b
    for (const m of text.matchAll(/\bfrom\s+([\w$.]+(?:\s+\w+)?(?:\s*,\s*[\w$.]+(?:\s+\w+)?)+)/gi)) {
      for (const part of m[1].split(',').slice(1)) {
        const t = part.trim().split(/\s+/)[0];
        if (t && !NOT_TABLE.test(t) && !out.some(x => x.toLowerCase() === t.toLowerCase())) out.push(t);
      }
    }
    return out;
  }

  // A MyBatis mapper XML: its namespace and statements. null when it is not one.
  function mapperXml(src) {
    src = String(src || '');
    const root = src.match(/<mapper\b[^>]*>/);
    if (!root) return null;
    const namespace = (root[0].match(/\bnamespace\s*=\s*"([^"]*)"/) || [])[1] || '';
    const statements = [];
    for (const m of src.matchAll(/<(select|insert|update|delete)\b([^>]*)>([\s\S]*?)<\/\1>/g)) {
      const id = (m[2].match(/\bid\s*=\s*"([^"]*)"/) || [])[1];
      if (id) statements.push({ kind: m[1], id, line: lineOf(src, m.index), tables: sqlTables(m[3]) });
    }
    return { namespace, statements };
  }

  // The SQL of MyBatis annotations on a Java mapper's methods (@Select("…")).
  function annotatedSql(info) {
    if (!info) return [];
    return info.methods.flatMap(md => md.annotations.filter(a => /^(Select|Insert|Update|Delete)$/.test(a.name))
      .map(a => ({ kind: a.name.toLowerCase(), id: md.name, line: md.line, tables: sqlTables(a.args.replace(/"\s*\+\s*"/g, ' ').replace(/"/g, ' ')) })));
  }

  // Outbound calls of an integration class: client calls with their lines, URLs and paths in strings, ${…} settings.
  const CALL = /\b([a-z]\w*(?:Client|Template|Rest|Http|Api|Gateway|Proxy|Stub|Service)?)\s*\.\s*(getForObject|getForEntity|postForObject|postForEntity|postForLocation|put|patchForObject|delete|exchange|execute|retrieve|get|post|patch|method|uri|send|invoke|call)\s*\(/g;
  const MAPPING = /^(GetMapping|PostMapping|PutMapping|DeleteMapping|PatchMapping|RequestMapping)$/;
  function httpCalls(src, info = javaClass(src)) {
    src = String(src || '');
    const m = mask(src);
    const calls = [], urls = [], keys = [];
    const seen = new Set();
    const add = (list, text, at) => { const k = `${list === calls ? 'c' : list === urls ? 'u' : 'k'}|${text}`; if (!seen.has(k)) { seen.add(k); list.push({ text, line: lineOf(src, at) }); } };
    for (const x of m.matchAll(CALL)) {
      // Only on a field or variable that looks like a client (restTemplate, webClient, paymentClient …).
      if (!/(client|template|rest|http|webclient|gateway|proxy|stub|api)/i.test(x[1])) continue;
      add(calls, `${x[1]}.${x[2]}(…)`, x.index);
    }
    for (const x of src.matchAll(/"((?:https?:\/\/|\/)[^"\s]*[A-Za-z{][^"\s]*)"/g)) if (m[x.index] === '"') add(urls, x[1], x.index);
    for (const x of src.matchAll(/\$\{([\w.\-]+)(?::[^}]*)?\}/g)) add(keys, x[1], x.index);
    // The HTTP mappings of an interface's methods (a Feign client: its @FeignClient is in the class's annotations).
    if (info) {
      for (const md of info.methods) {
        for (const a of md.annotations.filter(a => MAPPING.test(a.name))) {
          const verb = a.name === 'RequestMapping' ? ((a.args.match(/RequestMethod\.(\w+)/) || [])[1] || 'REQUEST') : a.name.replace('Mapping', '').toUpperCase();
          const path = (a.args.match(/"([^"]*)"/) || [])[1] || '';
          add(calls, `${verb} ${path} → ${md.name}()`.replace(/\s+/g, ' '), src.split('\n').slice(0, md.line - 1).join('\n').length);
        }
      }
    }
    return { calls, urls, keys };
  }

  // A configuration class: its @Bean methods and the settings it reads.
  function configOf(info, src = '') {
    if (!info) return { beans: [], keys: [] };
    const beans = info.methods.filter(md => md.annotations.some(a => a.name === 'Bean')).map(md => {
      const a = md.annotations.find(x => x.name === 'Bean');
      const named = (a.args.match(/"([^"]+)"/) || [])[1];
      return { name: named || md.name, type: md.returns, line: md.line };
    });
    const keys = [];
    const add = (text, line) => { if (!keys.some(k => k.text === text)) keys.push({ text, line }); };
    for (const a of info.annotations.filter(a => a.name === 'ConfigurationProperties')) add(`${(a.args.match(/"([^"]*)"/) || [])[1] || ''}.*`, info.line);
    for (const md of info.methods) for (const a of md.annotations.filter(a => a.name === 'ConfigurationProperties')) add(`${(a.args.match(/"([^"]*)"/) || [])[1] || ''}.*`, md.line);
    for (const x of String(src).matchAll(/\$\{([\w.\-]+)(?::[^}]*)?\}/g)) add(x[1], lineOf(src, x.index));
    return { beans, keys };
  }

  // A FreeMarker (.ftl) or Velocity (.vm) template, from its text: the values it fills in (${order.id}, $customer.name;
  // not its own loop and set names), the templates it pulls in (<#include>, <#import>, #parse, #include) and the
  // macros it defines. Comments (<#-- -->, ## and #* *#) are left out, keeping their lines.
  function templateOf(src, file = '') {
    const velocity = /\.vm$/i.test(file);
    const blank = m => m.replace(/[^\n]/g, ' ');
    const text = String(src || '').replace(velocity ? /#\*[\s\S]*?\*#|##[^\n]*/g : /<#--[\s\S]*?-->/g, blank);
    const lineAt = i => text.slice(0, i).split('\n').length;
    const all = (rx, pick = m => m[1]) => [...text.matchAll(rx)].map(m => ({ text: pick(m), line: lineAt(m.index) }));
    const once = list => list.filter((x, i) => x.text && list.findIndex(y => y.text === x.text) === i);
    const locals = new Set(velocity
      ? [...all(/#foreach\s*\(\s*\$!?\{?(\w+)/g), ...all(/#set\s*\(\s*\$!?\{?(\w+)/g)].map(x => x.text)
      : [...all(/<#list\s+[^>]*?\bas\s+(\w+)(?:\s*,\s*(\w+))?/g), ...all(/<#list\s+[^>]*?\bas\s+\w+\s*,\s*(\w+)/g), ...all(/<#(?:assign|local|global)\s+(\w+)/g)].map(x => x.text));
    // Macro parameters are its own names too: <#macro row item total>, #macro(row $item $total).
    const params = velocity ? all(/#macro\s*\(\s*\w+([^)]*)\)/g) : all(/<#macro\s+\w+([^>]*)>/g);
    for (const p of params) for (const n of p.text.match(/\w+/g) || []) locals.add(n);
    const vars = velocity
      ? all(/\$!?\{?([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)/g)
      : [...all(/\$\{\s*([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)/g), ...all(/<#list\s+([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)\s+as\b/g)];
    const variables = once(vars.filter(v => !locals.has(v.text.split('.')[0]))).sort((a, b) => a.line - b.line);
    const includes = once(velocity
      ? all(/#(?:parse|include)\s*\(\s*["']([^"']+)["']/g)
      : all(/<#(?:include|import)\s+["']([^"']+)["']/g));
    const macros = once(velocity ? all(/#macro\s*\(\s*(\w+)/g) : all(/<#macro\s+(\w+)/g));
    return { kind: velocity ? 'Velocity' : 'FreeMarker', variables, includes, macros };
  }

  const api = { mask, javaClass, constantsOf, mapperXml, annotatedSql, httpCalls, configOf, sqlTables, simpleType, templateOf };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else window.EnterpriseZLayers = api;
})();
