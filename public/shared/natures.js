// File natures: what a file probably is (Processor, Validator, Route, …), from its name and folders only, by rules the
// user can change in Settings. Shared by the browser page and the Node tests.
(function () {
'use strict';

// One rule a line, the first that fits wins (top to bottom; a nature can have several lines, each checked in its place): Nature=pattern, pattern. A file that no rule fits is Others. A pattern without / is a file name (* for any
// characters); with /, folders in a row and then a file name: routes/*.xml is an .xml file anywhere under a folder routes.
// a/**/*.java: the same, but a subfolder of a with no rule of its own is not looked at by file name first (see natureOf).
// {Folder} in a nature's name: the name of the file's own folder, first letter upper case, the rest lower case.
const DEFAULT = [
  '# Others: no nature (Java package and module descriptions)',
  'Others=package-info.java, module-info.java',
  'Test=src/test/*, *Test.java, *Tests.java, *IT.java',
  'Runner=*Runner.java',
  'Boot=*BootApplication.java, *Application.java',
  '# Build, pipeline, container, Git and API files, by their name',
  'Build=pom.xml, build.gradle, settings.gradle, *.gradle, *.gradle.kts, mvnw, mvnw.cmd, gradlew, gradlew.bat',
  'CI=Jenkinsfile, .gitlab-ci.yml, bitbucket-pipelines.yml',
  'Docker=Dockerfile, Dockerfile.*, *.dockerfile, docker-compose*.yml, docker-compose*.yaml, .dockerignore',
  'Git=.gitignore, .gitattributes, .gitmodules',
  'Swagger=openapi*.yml, openapi*.yaml, openapi*.json, swagger*.yml, swagger*.yaml, swagger*.json',
  '# 1) By the end of the file name, in any folder (ServiceImpl before Service, DAOImpl before DAO)',
  'Controller=*Controller.java',
  'Api=*Api.java',
  'Validator=*Validator.java',
  'Config=*Config.java, *Configure.java, *Configurer.java, *Configuration.java',
  'Resolver=*Resolver.java',
  'DAOImpl=*DAOImpl.java',
  'DAO=*DAO.java',
  'Mapper=*Mapper.java',
  'Repo=*Repo.java',
  'Command=*Command.java',
  'ServiceImpl=*ServiceImpl.java',
  'Service=*Service.java',
  'Utils=*Utils.java',
  'Utils=*Util.java',
  'Utils=*Utility.java, *Utilities.java',
  'Publisher=*Publisher.java',
  'Generator=*Generator.java',
  'Processor=*Processor.java',
  'Exception=*Exception.java',
  'Setup=*Setup.java',
  'Handler=*Handler.java, *Handle.java',
  'Builder=*Builder.java',
  'Template=*Template.java',
  'Endpoint=*Endpoint.java',
  'Router=*Router.java',
  'Listener=*Listener.java',
  'Filter=*Filter.java',
  'Interceptor=*Interceptor.java',
  'Aspect=*Aspect.java',
  'Job=*Job.java, *Scheduler.java, *Task.java',
  'Converter=*Converter.java, *Transformer.java',
  'Facade=*Facade.java',
  'Producer=*Producer.java',
  'Consumer=*Consumer.java',
  'Adapter=*Adapter.java',
  'Provider=*Provider.java',
  'Manager=*Manager.java',
  'Wrapper=*Wrapper.java',
  'Strategy=*Strategy.java',
  'Event=*Event.java',
  '# A Helper under a folder mapper is a Mapper[Helper] (before the Helper ending, which is Utils)',
  'Mapper[Helper]=mapper/**/*Helper.java',
  'Utils=*Helper.java',
  'Constants=*Constants.java',
  'Constant=*Constant.java',
  'Integration=*Client.java',
  'Repo=*Repository.java',
  'Config=*Properties.java',
  '# Data: the classes that hold data, for the API or the database',
  'Data=*Details.java, *Detail.java, *Dtl.java, *Dto.java, *Enum.java, *Enums.java, *Request.java, *RequestBody.java, *Req.java, *Response.java, *ResponseBody.java, *Res.java, *Info.java, *Information.java, *VO.java, *Entity.java, *Feature.java, *Group.java, *Base.java, *Status.java, *Message.java, *Factory.java, *Policy.java',
  '# MyBatis mapper XML by its name',
  'Mapper[XML]=*Mapper.xml, *Dao.xml, *DAO.xml',
  '# 2) A name that no ending above fits: by a word in it, in the same order (PaymentControllerV2.java is a Controller, OrderDAOWrapper.java a DAO).',
  '#    The word must start with a capital and end there, at a capital, a digit, _ or the end (Report.java has no Repo in it); not IT, Application',
  'Test=*Test*.java, *Tests*.java',
  'Runner=*Runner*.java',
  'Boot=*BootApplication*.java',
  'Controller=*Controller*.java',
  'Api=*Api*.java',
  'Validator=*Validator*.java',
  'Config=*Config*.java, *Configure*.java, *Configurer*.java, *Configuration*.java',
  'Resolver=*Resolver*.java',
  'DAOImpl=*DAOImpl*.java',
  'DAO=*DAO*.java',
  'Mapper=*Mapper*.java',
  'Repo=*Repo*.java',
  'Command=*Command*.java',
  'ServiceImpl=*ServiceImpl*.java',
  'Service=*Service*.java',
  'Utils=*Utils*.java',
  'Utils=*Util*.java',
  'Utils=*Utility*.java, *Utilities*.java',
  'Publisher=*Publisher*.java',
  'Generator=*Generator*.java',
  'Processor=*Processor*.java',
  'Exception=*Exception*.java',
  'Setup=*Setup*.java',
  'Handler=*Handler*.java, *Handle*.java',
  'Builder=*Builder*.java',
  'Template=*Template*.java',
  'Endpoint=*Endpoint*.java',
  'Router=*Router*.java',
  'Listener=*Listener*.java',
  'Filter=*Filter*.java',
  'Interceptor=*Interceptor*.java',
  'Aspect=*Aspect*.java',
  'Job=*Job*.java, *Scheduler*.java, *Task*.java',
  'Converter=*Converter*.java, *Transformer*.java',
  'Facade=*Facade*.java',
  'Producer=*Producer*.java',
  'Consumer=*Consumer*.java',
  'Adapter=*Adapter*.java',
  'Provider=*Provider*.java',
  'Manager=*Manager*.java',
  'Wrapper=*Wrapper*.java',
  'Strategy=*Strategy*.java',
  'Event=*Event*.java',
  'Utils=*Helper*.java',
  'Constants=*Constants*.java',
  'Constant=*Constant*.java',
  'Integration=*Client*.java',
  'Repo=*Repository*.java',
  'Config=*Properties*.java',
  'Data=*Details*.java, *Detail*.java, *Dtl*.java, *Dto*.java, *Enum*.java, *Enums*.java, *Request*.java, *RequestBody*.java, *Req*.java, *Response*.java, *ResponseBody*.java, *Res*.java, *Info*.java, *Information*.java, *VO*.java, *Entity*.java, *Feature*.java, *Group*.java, *Base*.java, *Status*.java, *Message*.java, *Factory*.java, *Policy*.java',
  '# 3) Only then by folder: a file that no name rule above fits, by the folder it is in or one of the folders above it (the nearest wins)',
  'CI=.github/workflows/*.yml, .github/workflows/*.yaml',
  'Swagger=api/**/*.yml, api/**/*.yaml',
  'Liquibase=db/changelog/**/*.xml, db/changelog/**/*.yml, db/changelog/**/*.yaml, db/changelog/**/*.sql',
  'Flyway=db/migration/**/*.sql',
  '# Any other .java file under a folder of a usual layer (any depth, also its subfolders)',
  'Service=service/**/*.java, services/**/*.java',
  'Processor=processing/**/*.java, processor/**/*.java, processors/**/*.java',
  'Integration=integration/**/*.java, client/**/*.java, clients/**/*.java, gateway/**/*.java',
  'Controller=controller/**/*.java, controllers/**/*.java, rest/**/*.java',
  'Exception=exception/**/*.java, exceptions/**/*.java',
  'Handler=handler/**/*.java, handlers/**/*.java',
  'Repo=repository/**/*.java, repo/**/*.java',
  '# Any other .java file under a folder command or commands (any depth, also its subfolders): Command',
  'Command=command/**/*.java, commands/**/*.java',
  '# Any other .java file under a folder api (any depth, also its subfolders): Api',
  'Api=api/**/*.java',
  '# Any other .java file under a folder validator or validators (any depth, also its subfolders): Validator',
  'Validator=validator/**/*.java, validators/**/*.java',
  '# Any other .java file under a folder config or configuration (any depth, also its subfolders): Config',
  'Config=config/**/*.java, configuration/**/*.java',
  '# Any other .java file under a folder constants or constant (any depth, also its subfolders): Constants',
  'Constants=constants/**/*.java, constant/**/*.java',
  '# Any other .java file under a folder router or routers (any depth, also its subfolders): Router',
  'Router=router/**/*.java, routers/**/*.java',
  '# Any other .java file under a folder listener or listeners (any depth, also its subfolders): Listener',
  'Listener=listener/**/*.java, listeners/**/*.java',
  '# Any other .java file under a folder vo, model, entity/entities, enum/enums or request/response/req/res/reqres (any depth, also its subfolders): Data',
  'Data=vo/**/*.java',
  'Data=model/**/*.java',
  'Data=entity/**/*.java, entities/**/*.java',
  'Data=enum/**/*.java, enums/**/*.java',
  'Data=request/**/*.java, response/**/*.java, req/**/*.java, res/**/*.java, reqres/**/*.java',
  '# Any other .java file under a folder dao (any depth): DAO',
  'DAO=dao/**/*.java',
  '# Any other .java file under a folder util or utils (any depth, also its subfolders): Utils',
  'Utils=util/**/*.java, utils/**/*.java',
  '# MyBatis mapper XML: an .xml file under a folder mapper (any depth)',
  'Mapper[XML]=mapper/**/*.xml, mybatis/**/*.xml, sqlmap/**/*.xml',
  '# Other files by their type (upper or lower case alike)',
  'Properties=*.properties',
  'YML=*.yml, *.yaml',
  'XML=*.xml',
  'XSD=*.xsd',
  'Template=*.vm, *.ftl',
  'JSON=*.json',
  'SQL=*.sql',
  'MarkDown=*.md',
  'Text=*.txt',
  'Script=*.sh, *.bat, *.cmd, *.ps1',
  'Config[File]=*.conf, *.cfg, *.ini, .env, *.env',
  'WSDL=*.wsdl',
  'HTML=*.html, *.htm, *.jsp',
  'Web=*.js, *.css, *.ts',
  'CSV=*.csv',
  'Key=*.jks, *.p12, *.pfx, *.pem, *.crt, *.cer, *.key, *.keystore, *.truststore',
  'Log=*.log',
  'Image=*.png, *.jpg, *.jpeg, *.gif, *.svg, *.ico, *.bmp',
  'Groovy=*.groovy',
  'Kotlin=*.kt, *.kts',
  '# Any other .java file: the name of its folder, first letter upper case, and [NA] (a file in mapper is Mapper[NA]; v1, v2, … and impl are skipped)',
  '{Folder}[NA]=*.java',
].join('\n');

// Saved rules that are only an older copy of the usual rules are replaced by the current ones (isOldDefault). The hashes
// (hashOf) of every earlier DEFAULT; when DEFAULT changes, move DEFAULT_HASH here and set it to the new one (a test checks it).
const DEFAULT_HASH = '5a5162d2';
const OLD_DEFAULTS = new Set([
  '13dd4d26',
  '3a800342',
  '842e79f0',
  '0dde8f70',
  '88771c6f',
  '5f967a99',
  '2dc9d7c7',
  '57559a30',
  '3537475a',
  '7f42e497',
  'c07b6c00',
  '813b22c3',
  '51d8bdea',
  '51b81f62',
  '96f785d3',
  'cc886565',
  'b5bef96f',
  '4143bfbb',
  '0d901005',
  'd0a3e333',
  '0c108bf3',
  '5a595c6a',
  '5fa91df2',
  'ce7859de',
  '0670271e',
  '02b9d447',
  '9fbfa5f7', 'ce0f87c9', '30d05896', 'c2c8a7d1', '29720283', 'bd63ddca', 'f4f573e2', '6a32a741',
  '0b1c219a', '5bec8c4c', '693bf211', '6763ccbc', '1c843f98', '8a69816d', '05ded430', 'c1e1a993',
  '141ab1c5', 'cbef18c8', '5725d821', '952662ec', 'c473f44d', 'a99d3fa2', 'a062faf9', 'c5c79830',
  'ffa11679',
]);
// FNV-1a of the text (line ends as \n, trimmed), as 8 hex digits.
function hashOf(text) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(String(text || '').replace(/\r\n/g, '\n').trim())) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
const isOldDefault = text => OLD_DEFAULTS.has(hashOf(text));
// The rule lines of the usual rules that a text does not have (comments left out): what saved rules miss.
const missingDefaults = text => {
  const have = new Set(String(text || '').split(/\r?\n/).map(l => l.trim().replace(/\s*=\s*/, '=')));
  return DEFAULT.split('\n').filter(l => l && !l.startsWith('#') && !have.has(l));
};

const glob = text => text.split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*');

// A file name pattern as a test. Upper or lower case alike, except that an ending written with a capital first
// letter (*Base.java) must start a word there: OrderBase.java and KnowledgeBase.java fit, Database.java does not.
// A word in the name, *DAO*.java: DAO must be a whole word there, starting with a capital and ending at a capital, a
// digit, _ or the end of the name (OrderDAOWrapper, OrderDaoV2, not Bandaoxx; *Repo*.java does not fit Report.java).
// Where a whole word is in a file name (without its extension): [[start, end], …], left to right.
function wordSpans(word, base) {
  const w = word.toLowerCase();
  const spans = [];
  for (let i = 0; i + w.length <= base.length; i++) {
    if (!/[A-Z]/.test(base[i]) || base.slice(i, i + w.length).toLowerCase() !== w) continue;
    const next = base[i + w.length];
    if (next === undefined || /[A-Z0-9_]/.test(next)) spans.push([i, i + w.length]);
  }
  return spans;
}
const WORD = /^\*([A-Z][A-Za-z0-9]*)\*(\.\w+)$/;     // *Mapper*.java: a word in the name
const ENDING = /^\*([A-Z][A-Za-z0-9]*)(\.\w+)$/;      // *Mapper.java: the end of the name
const baseOf = (name, ext) => (name.toLowerCase().endsWith(ext.toLowerCase()) ? name.slice(0, -ext.length) : null);
function nameTest(text) {
  const rx = new RegExp(`^${glob(text)}$`, 'i');
  const word = WORD.exec(text);
  if (word) return name => { const base = baseOf(name, word[2]); return base != null && wordSpans(word[1], base).length > 0; };
  if (!/^\*[A-Z]/.test(text)) return name => rx.test(name);
  const rest = new RegExp(`^${glob(text.slice(1))}$`, 'i');
  return name => {
    if (!rx.test(name)) return false;
    for (let i = 0; i < name.length; i++) if (/[A-Z]/.test(name[i]) && rest.test(name.slice(i))) return true;
    return false;
  };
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
  // word: a word in the name (*Mapper*.java), with where it is; ending: the end of the name (*Mapper.java).
  const w = !dirs.length && WORD.exec(file), e = ENDING.exec(file);
  const word = w ? { spans: path => { const base = baseOf(String(path).split('/').pop(), w[2]); return base == null ? [] : wordSpans(w[1], base); } } : null;
  const ending = e ? { span: path => { const base = baseOf(String(path).split('/').pop(), e[2]); return base == null ? null : [base.length - e[1].length, base.length]; } } : null;
  // wild: any file name (*.java), as the [NA] rules of a folder have; not with a/**/*.java, which keeps every subfolder.
  return { text, word, ending, dirs: dirs.length, wild: /^\*(\.\w+)?$/.test(file) && !segs.includes('**'), depth, rx: { test: path => depth(path) >= 0 } };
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
// {Folder} in a rule's name: the file's own folder (mapper -> Mapper); null for a file with no folder.
// Its nearest folder, past version folders (v1, v2.1) and impl: api/v1/X.java -> api, service/impl/X.java -> service.
const SKIP_FOLDER = /^(v\d+([._]\d+)*|impl)$/i;
const folderOf = path => String(path).split('/').slice(0, -1).reverse().find(f => !SKIP_FOLDER.test(f)) || '';
const nameOf = (r, path) => {
  if (!r.name.includes('{Folder}')) return r.name;
  const f = folderOf(path);
  return f ? r.name.split('{Folder}').join(f[0].toUpperCase() + f.slice(1).toLowerCase()) : null;
};
// Whether a rule gives that name (a {Folder} rule gives Mapper[NA], Impl[NA], …).
function gives(r, name) {
  if (!r.name.includes('{Folder}')) return r.name === name;
  const rx = new RegExp(`^${r.name.split('{Folder}').map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[A-Z0-9][^/]*')}$`);
  return rx.test(name);
}
// A rule of words in the name (every pattern *Word*.java): rules of this kind right after each other are weighed
// together, and the word that ends last in the name wins (PaymentMapperRepoImpl: Repo, not Mapper; on a tie, the
// first line). also: the natures of the other words in the name, those not inside the word that decided, Data left out (a hint).
const isWordRule = r => r.patterns.every(p => p.word);
const spansOf = (r, path) => r.patterns.flatMap(p => (p.word ? p.word.spans(path) : []));
function alsoOf(path, rules, name, span) {
  const also = [];
  for (const r of rules) {
    // Not Data: Request, Response, Info, … in a name mostly say what the class works on (RequestDAO, OrderRequestValidator).
    if (!isWordRule(r) || r.name === name || r.name === 'Data' || also.includes(r.name)) continue;
    if (spansOf(r, path).some(([a, b]) => !span || b <= span[0] || a >= span[1])) also.push(r.name);
  }
  return also;
}
function natureOf(path, rules) {
  const found = natureOnly(path, rules);
  if (!found) return found;
  // also: the other words in the name, then the other folders above the file that have a rule (vo/constants/X.java:
  // Constants, also Data), nearest first.
  const also = [...alsoOf(path, rules, found.name, found.span), ...(found.outer || [])];
  return { name: found.name, pattern: found.pattern, also: [...new Set(also)] };
}
function natureOnly(path, rules) {
  const fit = r => {
    if (nameOf(r, path) == null) return null;
    let best = null;
    for (const p of r.patterns) { const d = p.depth(path); if (d >= 0 && (!best || d > best.d)) best = { d, p }; }
    return best;
  };
  for (let i = 0; i < rules.length; i++) {
    const first = fit(rules[i]);
    if (!first) continue;
    if (rules[i].name.toLowerCase() === 'others') return null;  // a rule named Others: no nature
    if (isWordRule(rules[i])) {
      let best = null;
      for (let j = i; j < rules.length && isWordRule(rules[j]); j++) {
        for (const p of rules[j].patterns) {
          for (const span of p.word.spans(path)) if (!best || span[1] > best.span[1]) best = { r: rules[j], p, span };
        }
      }
      return { name: best.r.name, pattern: best.p.text, span: best.span };
    }
    let win = { r: rules[i], ...first };
    const fits = [win];  // every folder rule of this group that fits: the outer ones are a hint (also)
    if (isFolderRule(rules[i])) {
      let j = i + 1;
      for (; j < rules.length && isFolderRule(rules[j]); j++) {
        const f = fit(rules[j]);
        if (f) fits.push({ r: rules[j], ...f });
        if (f && f.d > win.d) win = { r: rules[j], ...f };
      }
      const parent = String(path).split('/').length - 2;  // the index of the file's own folder
      if (win.p.wild && parent > win.d) {
        for (; j < rules.length; j++) {
          const p = rules[j].patterns.find(x => !x.dirs && x.depth(path) >= 0);
          if (p && nameOf(rules[j], path) != null) return { name: nameOf(rules[j], path), pattern: p.text };
        }
      }
    }
    const name = nameOf(win.r, path);
    const outer = fits.filter(x => x !== win).sort((a, b) => b.d - a.d).map(x => nameOf(x.r, path)).filter(n => n && n !== name);
    return { name, pattern: win.p.text, span: win.p.ending ? win.p.ending.span(path) : null, outer };
  }
  return null;
}

const api = { DEFAULT, DEFAULT_HASH, parseRules, natureOf, gives, hashOf, isOldDefault, missingDefaults };
if (typeof module === 'object' && module.exports) module.exports = api;
else window.EnterpriseZNatures = api;
})();
