// File natures: what a file probably is (Processor, Validator, Route, …), from its name and folders only, by rules the
// user can change in Settings. Shared by the browser page and the Node tests.
(function () {
'use strict';

// One rule a line, the first that fits wins (top to bottom; a nature can have several lines, each checked in its place): Nature=pattern, pattern. A file that no rule fits is Others. A pattern without / is a file name (* for any
// characters); with /, folders in a row and then a file name: routes/*.xml is an .xml file anywhere under a folder routes.
// a/**/*.java: the same, but a subfolder of a with no rule of its own is not looked at by file name first (see natureOf).
const DEFAULT = [
  'Test=src/test/*, *Test.java, *Tests.java, *IT.java',
  'Runner=*Runner.java',
  'Boot=*BootApplication.java',
  '# Folder rules: of these, the folder nearest the file wins (com/x/api/pay/service/A.java is by service)',
  'Validator=api/validator/*Validator.java',
  'Validator[NA]=api/validator/*.java',
  'Controller=api/*Controller.java',
  'Api=api/*Api.java',
  'Api[NA]=api/*.java',
  'Config=config/*Config.java',
  'Resolver=config/*Resolver.java',
  'Config[NA]=config/*.java',
  'Constants=constants/*Constants.java, constant/*Constants.java',
  'Constants[NA]=constants/*.java, constant/*.java',
  'DAOImpl=dao/impl/*DAOImpl.java, dao/*DAOImpl.java',
  'DAOImpl[NA]=dao/impl/*.java',
  'DAO=dao/*DAO.java',
  'DAO[NA]=dao/*.java',
  'Mapper=data/mapper/*Mapper.java',
  'Mapper[NA]=data/mapper/*.java',
  'Mapper[XML]=mapper/*.xml',
  'Entity[Detail]=domain/entity/*Detail.java',
  'Entity[Feature]=domain/entity/*Feature.java',
  'Entity[Group]=domain/entity/*Group.java',
  'Entity[Base]=domain/entity/*Base.java',
  'Entity[NA]=domain/entity/*.java',
  'Repo=domain/repo/*Repo.java',
  'Repo[NA]=domain/repo/*.java',
  'Generator=integration/*Generator.java, client/*Generator.java, clients/*Generator.java, gateway/*Generator.java',
  'Config=integration/*Config.java, client/*Config.java, clients/*Config.java, gateway/*Config.java',
  'Processor=integration/*Processor.java, client/*Processor.java, clients/*Processor.java, gateway/*Processor.java',
  'Model[Response]=integration/*Response.java, client/*Response.java, clients/*Response.java, gateway/*Response.java',
  'Integration[NA]=integration/**/*.java, client/**/*.java, clients/**/*.java, gateway/**/*.java',
  'Model[Request]=model/*Request.java, dto/*Request.java',
  'Model[RequestBody]=model/*RequestBody.java, dto/*RequestBody.java',
  'Model[RequestDetail]=model/*RequestDetail.java, dto/*RequestDetail.java',
  'Model[Info]=model/*Info.java, dto/*Info.java',
  'Model[VO]=model/*VO.java, vo/*VO.java, dto/*VO.java',
  'Model[Details]=model/*Details.java, dto/*Details.java',
  'Model[Response]=model/*Response.java, vo/*Response.java, dto/*Response.java',
  'Model[NA]=model/*.java, vo/*.java, dto/*.java',
  'Command=processing/*Command.java',
  'Command[NA]=processing/*.java',
  'ServiceImpl=service/impl/*ServiceImpl.java, service/*ServiceImpl.java',
  'ServiceImpl[NA]=service/impl/*.java',
  'Service=service/*Service.java',
  'Service[NA]=service/*.java',
  'Utils=utils/*Utils.java',
  'Publisher=utils/*Publisher.java',
  'Utils[NA]=utils/*.java',
  '# Any other folder: by the end of the file name (RequestDetail before Detail; ServiceImpl before Service)',
  'Controller=*Controller.java',
  'Api=*Api.java',
  'Validator=*Validator.java',
  'Config=*Config.java',
  'Resolver=*Resolver.java',
  'DAOImpl=*DAOImpl.java',
  'DAO=*DAO.java',
  'Mapper=*Mapper.java',
  'Model[RequestDetail]=*RequestDetail.java',
  'Entity[Detail]=*Detail.java',
  'Entity[Feature]=*Feature.java',
  'Entity[Group]=*Group.java',
  'Entity[Base]=*Base.java',
  'Repo=*Repo.java',
  'Model[Request]=*Request.java',
  'Model[RequestBody]=*RequestBody.java',
  'Model[Info]=*Info.java',
  'Model[VO]=*VO.java',
  'Model[Details]=*Details.java',
  'Command=*Command.java',
  'ServiceImpl=*ServiceImpl.java',
  'Service=*Service.java',
  'Utils=*Utils.java',
  'Publisher=*Publisher.java',
  'Generator=*Generator.java',
  'Processor=*Processor.java',
  'Model[Response]=*Response.java',
].join('\n');

const glob = text => text.split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*');

// A file name pattern as a test. Upper or lower case alike, except that an ending written with a capital first
// letter (*Base.java) must start a word there: OrderBase.java and KnowledgeBase.java fit, Database.java does not.
function nameTest(text) {
  const rx = new RegExp(`^${glob(text)}$`, 'i');
  const m = /^\*([A-Z][^*]*)$/.exec(text);
  if (!m) return name => rx.test(name);
  return name => rx.test(name) && /[A-Z]/.test(name[name.length - m[1].length]);
}

// A pattern as a test of a path: { text, rx, dirs, name, depth(path) }. dirs: the folders in a row (none: a file name
// in any folder). depth: the index of the last of those folders in the path, the one nearest the file; -1 if it does not fit.
function patternOf(text) {
  const segs = text.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  if (!segs.length) return null;
  const file = segs.pop();
  const name = nameTest(file);
  const dirs = segs.filter(s => s !== '*' && s !== '**').map(s => new RegExp(`^${glob(s)}$`, 'i'));
  const depth = path => {
    const parts = String(path).split('/');
    if (!name(parts.pop())) return -1;
    if (!dirs.length) return 0;
    for (let k = parts.length - 1; k >= dirs.length - 1; k--) {
      if (dirs.every((d, i) => d.test(parts[k - dirs.length + 1 + i]))) return k;
    }
    return -1;
  };
  // wild: any file name (*.java), as the [NA] rules of a folder have; not with a/**/*.java, which keeps every subfolder.
  return { text, dirs: dirs.length, wild: /^\*(\.\w+)?$/.test(file) && !segs.includes('**'), depth, rx: { test: path => depth(path) >= 0 } };
}

// The rules of a text: { rules: [{ name, patterns: [{ text, rx }] }] (one per line, in order), names: [each nature once, in order],
// bad: [lines that are not a rule] }. Empty: DEFAULT.
function parseRules(text) {
  const rules = [];
  const bad = [];
  for (const raw of String(text || '').trim() ? String(text).split(/\r?\n/) : DEFAULT.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = /^([^=]+?)\s*=\s*(.+)$/.exec(line);
    const patterns = m ? m[2].split(',').map(p => p.trim()).filter(Boolean).map(patternOf).filter(Boolean) : [];
    if (!patterns.length) { bad.push(line); continue; }
    // The same nature on another line (upper or lower case alike): the same name, checked in this line's place.
    const same = rules.find(r => r.name.toLowerCase() === m[1].toLowerCase());
    rules.push({ name: same ? same.name : m[1], patterns });
  }
  return { rules, names: [...new Set(rules.map(r => r.name))], bad };
}

// The nature of a file: { name, pattern } of the first rule that fits, or null. A folder rule (every pattern with a folder)
// is weighed against the folder rules right after it: of those that fit, the one whose folder is nearest the file wins
// (on a tie, the first). So com/x/api/pay/service/A.java is by service, and dao/impl beats dao.
// When that is only a folder's "any file" rule ([NA]) and the file is in a subfolder with no rule of its own
// (service/helper/OrderDAO.java), the file name rules after the folder rules come first: DAO; [NA] when none fits.
const isFolderRule = r => r.patterns.every(p => p.dirs > 0);
function natureOf(path, rules) {
  const fit = r => {
    let best = null;
    for (const p of r.patterns) { const d = p.depth(path); if (d >= 0 && (!best || d > best.d)) best = { d, p }; }
    return best;
  };
  for (let i = 0; i < rules.length; i++) {
    const first = fit(rules[i]);
    if (!first) continue;
    let win = { r: rules[i], ...first };
    if (isFolderRule(rules[i])) {
      let j = i + 1;
      for (; j < rules.length && isFolderRule(rules[j]); j++) {
        const f = fit(rules[j]);
        if (f && f.d > win.d) win = { r: rules[j], ...f };
      }
      const parent = String(path).split('/').length - 2;  // the index of the file's own folder
      if (win.p.wild && parent > win.d) {
        for (; j < rules.length; j++) {
          const p = rules[j].patterns.find(x => !x.dirs && x.depth(path) >= 0);
          if (p) return { name: rules[j].name, pattern: p.text };
        }
      }
    }
    return { name: win.r.name, pattern: win.p.text };
  }
  return null;
}

const api = { DEFAULT, parseRules, natureOf };
if (typeof module === 'object' && module.exports) module.exports = api;
else window.EnterpriseZNatures = api;
})();
