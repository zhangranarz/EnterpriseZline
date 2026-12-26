// File natures: what a file probably is (Processor, Validator, Route, …), from its name and folders only, by rules the
// user can change in Settings. Shared by the browser page and the Node tests.
(function () {
'use strict';

// One rule a line, the first that fits wins (top to bottom; a nature can have several lines, each checked in its place): Nature=pattern, pattern. A file that no rule fits is Others. A pattern without / is a file name (* for any
// characters); with /, folders in a row and then a file name: routes/*.xml is an .xml file anywhere under a folder routes.
const DEFAULT = [
  'Test=src/test/*, *Test.java, *Tests.java, *IT.java',
  'Runner=*Runner.java',
  'Boot=*BootApplication.java',
  'Validator=api/validator/*Validator.java',
  'Validator[NA]=api/validator/*.java',
  'Controller=api/*Controller.java',
  'Api=api/*Api.java',
  'Api[NA]=api/*.java',
  'Config=config/*Config.java',
  'Resolver=config/*Resolver.java',
  'Config[NA]=config/*.java',
  'Constants=constants/*Constants.java',
  'Constants[NA]=constants/*.java',
  'DAOImpl=dao/impl/*DAOImpl.java',
  'DAOImpl[NA]=dao/impl/*.java',
  'DAO=dao/*DAO.java',
  'DAO[NA]=dao/*.java',
  'Mapper=data/mapper/*Mapper.java',
  'Mapper[NA]=data/mapper/*.java',
  'Entity[Detail]=domain/entity/*Detail.java',
  'Entity[Feature]=domain/entity/*Feature.java',
  'Entity[Group]=domain/entity/*Group.java',
  'Entity[Base]=domain/entity/*Base.java',
  'Entity[NA]=domain/entity/*.java',
  'Repo=domain/repo/*Repo.java',
  'Repo[NA]=domain/repo/*.java',
  'Generator=integration/*Generator.java',
  'Config=integration/*Config.java',
  'Processor=integration/*Processor.java',
  'Model[Response]=integration/*Response.java',
  'Integration[NA]=integration/*.java',
  'Model[Request]=model/*Request.java',
  'Model[RequestBody]=model/*RequestBody.java',
  'Model[RequestDetail]=model/*RequestDetail.java',
  'Model[Info]=model/*Info.java',
  'Model[VO]=model/*VO.java, vo/*VO.java',
  'Model[Details]=model/*Details.java',
  'Model[NA]=model/*.java, vo/*.java',
  'Command=processing/*Command.java',
  'Command[NA]=processing/*.java',
  'ServiceImpl=service/impl/*ServiceImpl.java',
  'ServiceImpl[NA]=service/impl/*.java',
  'Service=service/*Service.java',
  'Service[NA]=service/*.java',
  'Utils=utils/*Utils.java',
  'Publisher=utils/*Publisher.java',
  'Utils[NA]=utils/*.java',
  '# Any other folder: by the end of the file name (RequestDetail before Detail)',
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
  'Service=*Service.java',
  'Utils=*Utils.java',
  'Publisher=*Publisher.java',
  'Generator=*Generator.java',
  'Processor=*Processor.java',
  'Model[Response]=*Response.java',
].join('\n');

const glob = text => text.split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*');

// A pattern as a test of a path (upper or lower case alike).
function patternOf(text) {
  const segs = text.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  if (!segs.length) return null;
  const name = glob(segs.pop());
  const dirs = segs.filter(s => s !== '*' && s !== '**').map(glob);
  return new RegExp(`(?:^|/)${dirs.length ? `${dirs.join('/')}/(?:.*/)?` : ''}${name}$`, 'i');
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
    const patterns = m ? m[2].split(',').map(p => p.trim()).filter(Boolean).map(p => ({ text: p, rx: patternOf(p) })).filter(p => p.rx) : [];
    if (!patterns.length) { bad.push(line); continue; }
    // The same nature on another line (upper or lower case alike): the same name, checked in this line's place.
    const same = rules.find(r => r.name.toLowerCase() === m[1].toLowerCase());
    rules.push({ name: same ? same.name : m[1], patterns });
  }
  return { rules, names: [...new Set(rules.map(r => r.name))], bad };
}

// The nature of a file: { name, pattern } of the first rule that fits, or null.
function natureOf(path, rules) {
  for (const r of rules) {
    const p = r.patterns.find(x => x.rx.test(path));
    if (p) return { name: r.name, pattern: p.text };
  }
  return null;
}

const api = { DEFAULT, parseRules, natureOf };
if (typeof module === 'object' && module.exports) module.exports = api;
else window.EnterpriseZNatures = api;
})();
