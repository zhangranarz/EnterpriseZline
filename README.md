# EnterpriseZline

A small local web tool for tracing an Enterprise API through its code. Type the **API method** (e.g. `processSubmitApi`) or the **API path** (e.g. `/spl/orders/submit`, looked up in the Repository's Controller list); the **API** interface and the **Controller** next to it are found in the Repository tab's lists (or give their locations in Bitbucket in the **APIController** box), and the **Command** from the Controller. It pulls them and follows the method: the API method of that name, the Controller method that implements it, and the Command and Validator it names or the Command it calls.

## Setup

1. Windows: nothing to install (see *Running on another computer*). Elsewhere: Node.js 18 or newer, with no `npm install` needed.
2. Double-click `start.cmd` (or run `npm start`) and open http://127.0.0.1:5181.
3. Open the **⚙ Settings** tab and, under **Bitbucket**, enter:
   - **Bitbucket URL**: the address you open Bitbucket at (with any context path, e.g. `https://git.bank.com/bitbucket`), or `https://bitbucket.org` for Cloud.
   - **User ID** and **Password**. If your Bitbucket uses SSO or two-factor login, use an HTTP access token as the password. Bitbucket Cloud needs an API token, not your account password.

   Click **Log in** to check it; it takes you back to the **Enterprise Trace** tab, where you pull files. The password is sent only to this local server and on to Bitbucket, and is never saved. The other fields are remembered in your browser.

With the Node.js server you can also preset the URL and defaults in a `.env` file (see `.env.example`). `.env` is git-ignored.

If your company uses its own TLS certificate authority, start Node with `NODE_EXTRA_CA_CERTS=path\to\corp-ca.pem`.

## Try it without Bitbucket

`samples/` holds a demo Endpoint, API interface and Controller (plus a JAX-RS example) and `tools/mock_bitbucket.py`, a pretend Bitbucket that serves them (Python only). See [samples/README.md](samples/README.md) for the steps.

## Running on another computer

EnterpriseZline has three interchangeable servers, all with the same page, behaviour and security rules. `start.cmd` uses the first one the laptop can run:

| Server | Needs |
|---|---|
| `server.js` | Node.js 18+ |
| `server.py` | Python 3.7+ (standard library only, no `pip install`) |
| `server.ps1` | Windows PowerShell 5.1, built into Windows 10/11 |

1. Get the code: `git clone https://github.com/zhangranarz/EnterpriseZline.git`, or **Code > Download ZIP** on GitHub and unzip it. (Don't run `start.cmd` from inside the ZIP.)
2. Double-click `start.cmd`. It opens http://127.0.0.1:5181 **on that same computer**.

To start one by hand: `node server.js`, `python server.py --open` (or `py -3 server.py --open`), or `powershell -NoProfile -ExecutionPolicy Bypass -File server.ps1 -Open`.

If it doesn't work:
- *Blocked by group policy* / *"running scripts is disabled on this system"*: your company blocks that runtime. `start.cmd` tries the others first, so this means none of Node.js, Python or PowerShell scripts is allowed. Ask IT to approve one of them.
- *"Python was not found; run without arguments to install from the Microsoft Store"*: that is a Windows shortcut, not Python. Python isn't installed.
- *Window flashes and closes*: open a Command Prompt in the folder and run `start.cmd` there to see the message.
- *`EADDRINUSE`*: something already uses port 5181. Run `set PORT=5182` then `start.cmd`, and open http://127.0.0.1:5182.
- *"Tunnel connection failed: 407 Proxy Authentication Required"* (Python server): the company web proxy wants a Windows sign-in Python can't do. The Python server now connects directly when that happens (`--proxy auto`, the default), which works for an internal Bitbucket on the VPN. If it still fails: `python server.py --open --proxy direct`, or, if Bitbucket is only reachable through the proxy, `--proxy http://user:password@proxy-host:port`.
- *"Could not reach Bitbucket"*: that laptop can't reach the Bitbucket server. Connect to the company network/VPN and check the URL opens in its browser.
- *`UNABLE_TO_GET_ISSUER_CERT_LOCALLY`* or *`SELF_SIGNED_CERT_IN_CHAIN`*: your company's certificate authority. Run `set NODE_EXTRA_CA_CERTS=C:\path\to\corp-ca.pem` before `start.cmd`.
- The server only accepts connections from the computer it runs on. Opening `127.0.0.1:5181` on one laptop never reaches the server on another; run it on each laptop.

## Pick from Excel

Instead of typing Bitbucket details, keep them in an Excel sheet. The first sheet needs a header row with these columns (any order; a title row above it is fine; other columns such as Branch are ignored):

| Bitbucket URL | Project key | Repository |
|---|---|---|
| https://bitbucket.yourcompany.com | ENT | enterprise-api |
| | | enterprise-batch |
| | PAY | pay-api |

One row per repository. An empty **Bitbucket URL** or **Project key** cell means "same as the row above", so you only need to write them once (merged cells work too). **Download** in Settings gives you a template CSV to start from.

1. In the **⚙ Settings** tab, click **Load** and choose the `.xlsx` (or `.csv`) file. It is read in your browser only, and remembered there until you click **Forget**. The **Bitbucket URL** is filled in from it (a dropdown if the sheet has several; **Other URL…** to type one).
2. In the **Enterprise Trace** tab, type the **API method** (`processSubmitApi`, also `processSubmitApi()` or `PaymentApi.processSubmitApi`) or an **API path** (anything with a `/`: `/spl/orders/submit`, or a whole URL; see *API path* below). The **APIController** box can stay empty: Pull fills it in (see below); or fill it in yourself. It sits in one **Files** section that you can **Hide** (and **Expand** again) from its heading, remembered in the browser; hidden, the heading lists the files filled in, and Pull opens it again if a file is missing. It has URL, Project and Repository, then a row each for **Controller File**, **API File** and **Command File** (in this order), each with its own **Path**, File and Extension (the Command had a box of its own before: a Command File saved there moves into its row, once). A file Pull finds in another repository (a base) is tagged with that repository's name in its row, e.g. *Command File `spl-core`*, and pulled from there:

   | Part | Input |
   |---|---|
   | URL | the Bitbucket URL, filled in from Settings |
   | Project, Repository | dropdowns from the sheet, Repository narrowed by Project; **Other…** to type a value (plain text boxes without a sheet) |
   | Path | text |
   | Controller File / API File / Command File | the file name, text |
   | Extension | dropdown: `.java` (default), `.xml`, `.properties`, `.yml`, `.yaml`, `.json`, `.sql`, `.wsdl`, `.xsd`, `.kt`, `.groovy`, `.gradle`, `.jsp`, `.txt`, *(no extension)*, or **Other…** to type one; added unless File already ends with it |

3. Each file's joined Bitbucket URL updates as you change the parts: at the end of each file's row (Controller File, API File, Command File) in the APIController box. You can edit it before pulling:
   `URL /projects/ Project /repos/ Repository /browse/ Path / File Extension`

   The **Command File** row can stay empty when the Controller method carries `@CommandHandler(command = "…")` or `@MultipartHandler(handler = "…")`: the Command file is then found and pulled by itself, and the row is filled in with it (see below).

   No branch is added, so Bitbucket uses the repository's default branch. To pull another branch, add `?at=<branch>` to the end yourself. A file with no name is skipped.
4. Click **Pull from Bitbucket** (or press Enter).

Old `.xls` files aren't supported. In Excel, use *File > Save As > Excel Workbook (.xlsx)* or CSV.

## Repository tab

The **Repository** tab has two tabs of its own: **Source** (tray icon), with the repository boxes and the **Pull from Bitbucket** button, and **Results** (layers icon, with how many repositories), with the repositories pulled this session, **Export…**, and the results of the one shown (Folders, Endpoints, Components). A Pull that works switches to **Results**; the status line shows in both.

To see how a repository is laid out: under **Source** pick the Project and Repository (from the Excel list, like the Enterprise Trace boxes; the URL comes from Settings), optionally a **Path** to scan only one folder and a **Branch** (e.g. `develop` or `release/2.1`; also a tag, `refs/tags/v1`, or a commit id; empty: the default branch; remembered), and click **Pull from Bitbucket**. Every file under it is listed through Bitbucket's REST API (`/rest/api/1.0/projects/…/repos/…/files`, all pages, with `at=refs/heads/<branch>`; on Bitbucket Cloud the `src` listing of the branch) and shown as a folder tree: each folder with how many files it holds, starting hidden (click to **Expand**, or **Expand all** / **Hide all**), each file a link to it in Bitbucket. **Filter file names** shows only the files whose name or path contains the text, with their folders opened. At most 50,000 files are listed; for a bigger repository, scan one folder at a time with Path.

**Branch**: the files are listed, read (for every list) and linked on that branch; the status says *Scanned PROJECT/repo @ develop*, and the scan shows as *repo @ develop* under **Pulled**. The base repository is scanned and looked up on its default branch, and a scan of a branch is never used as the base of another one. The lists are saved per repository, not per branch: Enterprise Trace uses those of the last scan, and pulls its files from the default branch unless their URL names another one. The offline copy has the default branch only (the status says so when a Branch is filled in). An unknown branch: *Not found: … on branch …*.

**Skip folders** (Settings): a file under a folder of one of these names, at any depth, is not listed at all: not in Folders, in no list, never looked up. The usual ones are `target, build, out, node_modules, generated-sources, .idea` (build output and IDE settings, where copied classes would give *several files* in Enterprise Trace); change them there (comma-separated; `gen*` and `x/gen` work as in the folder boxes; case ignored; empty: nothing skipped; **Restore the usual folders**). A folder scanned with **Path** is still listed (only the folders below it count: Path `build/reports` lists its files). The status says how many files were left out. It applies to the next Pull, also of the base.

Each file has a tag with its probable **nature**, from the end of its file name (nothing is read), whatever its folder: *Controller* for `PaymentController.java`, *Command* for `SubmitCommand.java`, …; any other `.java` file gets the name of its folder and `[NA]`: *Mapper[NA]* for `data/mapper/OrderTool.java`. A file in a folder named after a country (**Settings › Countries**: `vn`, `sg`, `id`, `th`, `my`, …) gets that country's code next to its name, e.g. **VN** for `processing/vn/VnOrderCommand.java`, and a **Country** column in Copy and Export; the country folder is skipped for the `[NA]` name (`web/sg/SgOrderPage.java` is Web[NA], not Sg[NA]). The buttons above the tree, e.g. **Service 84**, show only the files of one nature (in the order of the rules, with the natures of one family together: Mapper with Mapper[XML] and Mapper[Helper], Config with Config[File], …), with their folders opened (with the filter too); **Others** has those that no rule fits. Next to it, the lists of this tab that pick the file by their folder boxes, e.g. *Util list* (the boxes as they are now: test files only when the scan is of a test folder). Names and lists do not always agree, and **Check** shows the files to look at: those whose nature says they belong in a list that does not pick them, as `api/PaymentController.java` (a *Controller*, while the Controller list picks `api/*ApiController.java`). Each is marked *not in Controller list*, with a button such as **+ Controller: api** that adds its folder (a `v2` or `impl` folder counts for the one above), with the pattern of its nature, to that list's folder box and reads that list again. A nature is meant for the lists in the table under *How a file gets into a list* below (the natures each list takes, and those it also keeps in its folders) (by the nature's name, so a nature not named here, such as most [NA] ones, is not checked). A file in any one of the lists meant for its nature is fine: an `integration/…Config.java` in the Integration list is not flagged for missing the Config list. A *Folder*[NA] nature is only checked when a list is meant for it (Constants[NA] from your own rules). A file in a list that its name does not suggest is not a problem and is not marked. **Copy** copies the files shown, with File, Country, Nature, Also, In lists, Check, File path and the rule. The rules are in **Settings › File natures**, one a line, and the first that fits wins, from the top (a nature can have several lines, each checked in its own place). Rules you write can also use folders (`api/*.java`). Folder rules next to each other are weighed together: of those that fit, **the folder nearest the file wins** (on a tie, the first line), so `com/bank/api/payments/service/PayTool.java` is a Service (also: Api), not Api, and `dao/impl` beats `dao`. In rules you write, a folder rule like `service/*.java` (one `*`, no `**`) is weighed differently: a file in a **subfolder with no rule of its own** (`service/helper/OrderDAO.java`) is first matched by the file name rules after it, and gets the folder's nature only when none fits; write `service/**/*.java` for a folder whose every subfolder stays its own (the usual rules all use `**`). `{Folder}` in a nature's name is the file's folder (`{Folder}[NA]=*.java` is the last of the usual rules). The form is `Nature=pattern, pattern`, where `*Processor.java` is a file name (`*` for any characters) and `routes/*.xml` an `.xml` file anywhere under a folder `routes`; upper or lower case does not matter, `#` starts a comment, and **Restore the usual rules** brings back these, checked in this order: **1) the end of the file name**, **2) a word inside the file name**, and only when no name rule fits, **3) the folder** it is in or a folder above it (one exception: every file under `src/test` is a Test, whatever its name), then the file type:

| Nature | Files |
|---|---|
| Others (first) | `package-info.java`, `module-info.java`: no nature |
| Test | under `src/test`, or ending in `Test`, `Tests`, `IT` |
| Runner, Boot | ending in `Runner`; `BootApplication` or `Application` (the Spring Boot main class, `PayApplication.java`; a class named like `LoanApplication.java` is a Boot too) |
| Build | `pom.xml`, `build.gradle`, `settings.gradle`, `*.gradle`, `*.gradle.kts`, `mvnw`, `gradlew` (and their `.cmd`/`.bat`) |
| CI | `Jenkinsfile`, `.gitlab-ci.yml`, `bitbucket-pipelines.yml` |
| Docker | `Dockerfile`, `Dockerfile.*`, `*.dockerfile`, `docker-compose*.yml`, `.dockerignore` |
| Git | `.gitignore`, `.gitattributes`, `.gitmodules` |
| Swagger | `openapi*.yml`/`.yaml`/`.json`, `swagger*.yml`/`.yaml`/`.json` |
| Controller, Api, Validator, Config, Resolver | ending in `Controller`, `Api`, `Validator`; `Config`, `Configure`, `Configurer` or `Configuration` (all Config); `Resolver` |
| DAOImpl, DAO, Mapper | ending in `DAOImpl`, `DAO`, `Mapper` |
| Repo | ending in `Repo` |
| Command, Service | ending in `Command`, `ServiceImpl` or `Service` (both Service) |
| Utils, Publisher, Generator, Processor, Exception, Setup, Handler, Builder, Template, Endpoint, Router | ending in `Utils`, `Util`, `Utility`, `Utilities` or `Helper` (all Utils; a Helper under a folder `mapper` is Mapper[Helper], checked just before), `Publisher`, `Generator`, `Processor`, `Exception`, `Setup`, `Handler` or `Handle` (both Handler), `Builder`, `Template`, `Endpoint`, `Router` (a `.java` file; `.vm` and `.ftl` files are Template by their type) |
| Listener, Filter, Interceptor, Aspect, Job, Converter, Facade, Producer, Consumer, Adapter, Provider, Manager, Wrapper, Strategy, Event | ending in `Listener`, `Filter`, `Interceptor`, `Aspect`; `Job`, `Scheduler` or `Task` (all Job); `Converter` or `Transformer` (both Converter); `Facade`, `Producer`, `Consumer`, `Adapter`, `Provider`, `Manager`, `Wrapper`, `Strategy`, `Event` |
| Constants, Integration, Repo, Config | ending in `Constants` or `Constant` (both Constants); `Client` or `Gateway` (both Integration: `PayGateway.java`; as the last word also `payment/utils/PaymentConsumerGateway.java`, not Consumer and not Utils); `Repository`; `Properties` |
| Data | the classes that hold data, for the API or the database: ending in `Details`, `Detail` or `Dtl`; `Dto`, `Enum` or `Enums`; `Request`, `RequestBody` or `Req`; `Response`, `ResponseBody` or `Res`; `Info` or `Information`; `VO`; `Entity`, `Feature`, `Group` or `Base`; `Status`, `Message`, `Factory` or `Policy` (`PayReq.java` and `PayRes.java`, not `Prereq.java` or `Pres.java`) |
| *2) by a word in the name* | a `.java` name that **no ending above fits** is checked for each of those words inside it: `PaymentControllerV2.java` is a Controller, `OrderDAOV2.java` a DAO, `OrderCommandStep.java` and `vo/CommandSpec.java` Commands. When the name has **several** of these words, **the word that ends last decides** (Java names usually end with what the class is): `PaymentMapperRepoImpl.java` is a Repo, `OrderDAOServiceV2.java` a Service, `OrderServiceImplV2.java` a Service; on a tie, the rule higher up. The other words show next to the nature as a grey hint, **also: Mapper**, in Folders and in the Also column of Copy and Export (only a hint: the file has one nature, is counted once and is checked for that nature only; the Data words such as Request or Response are left out of the hint, since they mostly say what a class works on: `RequestDAO.java` is a DAO with no hint). An ending (level 1) gets the hint too: `PaymentMapperRepo.java` is a Repo, also: Mapper. `OrderRequestValidatorV2.java` is a Validator, `StatusEnumType.java` and `MessageHeader.java` Data (not `Enumeration.java`; `MessageListener.java` stays a Listener, it ends later). The word must be whole: it starts with a capital and ends at a capital, a digit, `_` or the end of the name, so `Report.java` has no Repo, `Result.java` no Res, `Void.java` no VO, `Recommendation.java` no Command, and `Configurable.java` no Config (while `ConfigurationLoader.java` is a Config); `IT` and `Application` are only endings (`ITAsset.java` is no Test, `ApplicationContextHolder.java` no Boot). A name ending in a word keeps that ending: `TranDAOBase.java` is Data (`Base`), `OrderCommandHandler.java` a Handler |
| *3) then, by folder* | **only a file that no name rule above fits** is matched by the folder it is in or a folder above it; when several fit, the nearest folder wins, and the outer ones show as the hint: `vo/constants/billment/X.java` is Constants, *also: Data* (`constants/vo/X.java` is Data, *also: Constants*) |
| CI, Swagger, Liquibase, Flyway | `.yml` files under `.github/workflows`; `.yml`/`.yaml` files under a folder `api`; files under `db/changelog` (`.xml`, `.yml`, `.sql`); `.sql` files under `db/migration` |
| Service, Processor, Integration, Controller, Exception, Handler, Repo | any other `.java` file under a folder of a usual layer, also in its subfolders: `service` or `services`; `processing`, `processor` or `processors`; `integration`, `client`, `clients` or `gateway`; `controller`, `controllers` or `rest`; `exception` or `exceptions`; `handler` or `handlers`; `repository` or `repo` (`service/OrderTool.java` is a Service, `gateway/PayTool.java` an Integration) |
| Command | any other `.java` file under a folder `command` or `commands`, also in its subfolders: `command/OrderStep.java` |
| Api | any other `.java` file under a folder `api`, also in its subfolders: `api/PaymentTool.java`, `api/v2/impl/X.java` (a nearer folder with its own rule wins: `api/validator/OrderRules.java` is Validator; an `api` folder in the package path, `com/bank/api/pay/X.java`, still makes a file Api when no nearer folder has a rule) |
| Validator | any other `.java` file under a folder `validator` or `validators`, also in its subfolders: `api/validator/OrderRules.java`, `validator/sub/AmountCheck.java` (a name with its own rule keeps it: `validator/OrderRequest.java` is Data) |
| Config | any other `.java` file under a folder `config` or `configuration`, also in its subfolders: `config/WebSecurity.java`, `config/db/PoolSetting.java`, `integration/config/PayBeans.java` (a name with its own rule keeps it: `config/DbSetup.java` is Setup) |
| Constants | any other `.java` file under a folder `constants` or `constant`, also in its subfolders: `constants/OrderChannel.java`, `constant/sub/ErrorCodes.java` (a name with its own rule keeps it: `constants/AppConstant.java` is Constant) |
| Router | any other `.java` file under a folder `router` or `routers`, also in its subfolders: `router/OrderRoutes.java`, `router/sub/X.java` |
| Listener | any other `.java` file under a folder `listener` or `listeners`, also in its subfolders: `listener/OrderListener.java`, `listener/kafka/PayEvents.java` |
| Data | any other `.java` file under a folder `vo`, `model`, `entity`, `entities`, `enum`, `enums`, `request`, `response`, `req`, `res` or `reqres`, at any depth: `vo/EvaTransa.java`, `model/payment/Card.java`, `entity/TranRec.java`, `enums/Channel.java`, `request/PayIn.java`, `reqres/sub/PayOut.java` (a name with its own rule keeps it: `reqres/OrderService.java` is a Service; a nearer folder with its own rule wins: `entity/dao/X.java` is DAO) |
| DAO | any other `.java` file under a folder `dao`, at any depth: `dao/TranTool.java` |
| Utils | any other `.java` file under a folder `util` or `utils`, also in its subfolders: `util/Tran.java`, `utils/sg/SgDate.java` (`utils/SgDateHelper.java` is Utils by its name too) |
| Mapper[XML] | an `.xml` file under a folder `mapper`, `mybatis` or `sqlmap`, at any depth (MyBatis mapper XML, e.g. `resources/mapper/OrderDao.xml`); by name, anywhere, an `.xml` file ending in `Mapper`, `Dao` or `DAO` (`resources/OrderMapper.xml`) |
| Properties, YML, XML, XSD, Template, JSON, SQL, and more by type | any other file by its type: `.properties`; `.yml` or `.yaml`; `.xml` (route files); `.xsd`; `.vm` or `.ftl` (Velocity and FreeMarker templates); `.json` (JSON); `.sql` (SQL); `.md` (MarkDown); `.txt` (Text); `.sh`, `.bat`, `.cmd`, `.ps1` (Script); `.conf`, `.cfg`, `.ini`, `.env` (Config[File]); `.wsdl` (WSDL); `.html`, `.htm`, `.jsp` (HTML); `.js`, `.css`, `.ts` (Web); `.csv` (CSV); `.jks`, `.p12`, `.pfx`, `.pem`, `.crt`, `.cer`, `.key`, `.keystore`, `.truststore` (Key); `.log` (Log); `.png`, `.jpg`, `.jpeg`, `.gif`, `.svg`, `.ico`, `.bmp` (Image); `.groovy` (Groovy); `.kt`, `.kts` (Kotlin); upper or lower case alike |
| *Folder*[NA] | any other `.java` file: the name of the folder it is in, first letter upper case, the rest lower case, and `[NA]`: `data/mapper/X.java` is Mapper[NA]; version folders (`v1`, `v2.1`) and `impl` are skipped, so `service/impl/Helper.java` is Service[NA] and `api/v1/X.java` Api[NA] |
| Others | every other file (e.g. `.jar`, `.zip`, a file with no extension), `package-info.java`, or a `.java` file in no folder |

A name says what a file is meant to be, not what its code does: a badly named class gets the wrong tag, and a file has one nature only (`PaymentValidatorTest.java` is a Test, and a Runner is a Runner in any folder). Upper or lower case does not matter (`OrderDao.java` is a DAO), except that an ending must start a word, with a capital: `OrderBase.java` and `KnowledgeBase.java` are Data, `Database.java` is not, and `Audit.java` is not a Test (`*IT.java`). Rules you change in Settings are saved in this browser and used instead of the usual ones, also after the usual rules change: Settings then says so in red (with how many lines of the usual rules yours lack), Folders shows *(your own rules)* next to Nature, and **Restore the usual rules** brings these back. Saved rules that are only an older copy of the usual rules are replaced by the current ones on their own.

The results are in sub-tabs under the button: **Folders** (the tree above), **Endpoints**, **Components** and **DB Config**, each with its count (for Endpoints and Components, the counts of their sub-sub-tabs added up) (`…` while it is still reading). One shows at a time; click one, or use the arrow keys. The last one chosen is remembered in the browser and stays chosen when you pull again.

**Endpoints** has the lists of how a request comes in: **Controller** (opens by default; the choice is remembered), **API File**, **Endpoint**, **Router**, **Validator** and **Processing**. **Components** has the lists of the code that does the work: **Service**, **DAO**, **Domain**, **Integration**, **Config**, **Constants**, **Model**, **Web**, **Messaging & Jobs**, **Support**, **Templates** and **Util**. Endpoint to Processing and the Components lists other than Util are described under *The folder lists* below. (The Endpoint File list, its Endpoint index and **Find Endpoint** were removed: type the Endpoint File in the Enterprise Trace tab.)

Reading many files takes time (about a minute per 1,500, depending on Bitbucket): each list shows how far it is and about how long it still takes, and its **Map …** button is a **Stop** button meanwhile; what was read until then is kept, and the note says the list is not complete. A file is read once per scan, so mapping again with other folder names, or after Stop, only reads the new ones. When Bitbucket asks to slow down (HTTP 429), the tool waits and goes on. A list too big for the browser's storage works in the Enterprise Trace tab until the page is reloaded; the note says so.

**API File** and **Controller** list Java files by folder and file name: `api/*Api.java` (e.g. `PaymentApi.java`) and `api/*ApiController.java` (e.g. `PaymentApiController.java`), in a folder named `api` and every folder under it. **API File** reads each file and has one row per method, with these columns on screen: **File**, linked to the method's line in Bitbucket, **Country** (by a folder of the file, see *Countries*), **API Method**, **Request** (the types of its parameters, `—` without any), **Response** (the type it returns), e.g. `paymentProcess`, `PaymentRequest` and `APIResponse<PaymentResponse>` for `APIResponse<PaymentResponse> paymentProcess(PaymentRequest request)`, and **File path** (**Copy** and **Export** keep Class, API Method, Country, Request, Response, File, Line, File path, Repository). Constructors, private methods and methods inherited from a parent interface are not listed; files without a method are counted in the note. **Controller** does the same for the Controller files, with its columns in this order on screen: **File**, **Country**, **RequestMapping**, **PostMapping**, **API Method**, **Command**, **Validator**, **File path** (**Copy** and **Export** keep Class, API Method, Country, Handler, Handler kind, Other, RequestMapping, PostMapping, Command, Command found by, Validator, Validator file, Validator found by, File, Line, File path, Repository). The columns: **RequestMapping**, the class's `@RequestMapping("/payments")` path, the part every method's path starts with (*from Base* when it is written on a parent class; `—` without one); **PostMapping**, the path of its `@PostMapping("/submit")` (hold the mouse over it for the whole path with the class's); **Command**, with the method's handler under the file: `@CommandHandler orders.submit` for `@CommandHandler(command = "orders.submit", validator = "…")`, `@MultipartHandler verifyHandler` for `@MultipartHandler(handler = "verifyHandler", type = MultipartTypes.HAS_UPLOAD)` (or another `@…Handler`), only the annotation when the name is the class of the file, the other attributes below it except the validator (`type: HAS_UPLOAD`; hold the mouse over it for the annotation as written; **Copy** and **Export** keep **Handler**, **Handler kind** and **Other** as columns of their own). The file is the class the handler names, linked: the class whose `@Component("orders.submit")` (also `@Service`, `@Named`, …, or Spring's default name, `orderSubmitCommand`; a name written as a constant, `@Component(OrderCheckValidator.BEAN_ID)`, `@Component(BEAN_ID)` or `@Component(BeanIds.CHECK)` from another file, is looked up in the repository) is the handler's name, tagged *by @Component*; else, as before, the file of the class the name gives (`Submit.java` for `orders.submit`, `GetPaymentCommand.java` for `GetPaymentCommand`), tagged *by class name*; else, and also for a method with no handler at all, the class whose `@Component` is the method's API path with each `/` as a dot (`/orders/cancel`, class and method mapping joined, is `@Component("orders.cancel")`; not a Validator; a path with `{…}` is not used), tagged *by API path*; *not found* when none is there (the bean names are read from the files whose nature is Command, Processor or Validator, and in a base repository from the files with such a name); and **Validator**, the class the handler's `validator = "…"` names, found the same way (by `@Component`, else by class name, in the Controller's own `validator` folder first (`com/api/validator` for `com/api/PaymentController.java`), then in any folder named `validator` or `validators`, then anywhere; the name as written is shown above it when it is not the class name; **Copy** has the name, the file and how it was found). A mapping written on the API interface is shown with *from PaymentApi*; another kind has its HTTP method before it (`GET /status`). `—`: the method has none. Test files are left out. Both can be changed in the box and are remembered: `api` lists every Java file there, `api/*Controller.java` also `PaymentController.java`, several are separated by commas; then click **Find files**. **Copy** copies a list tab-separated.

(The **Routes** and **Template** lists, with the Routes index, were removed, and so was the Route step of the Enterprise Trace tab.)

**DB Config** is a reference table of the parameters kept in database tables, e.g. `SYSTEM.MAX_COUNT`, read by `ParamUtil.getParam("SYSTEM.MAX_COUNT")` as `SELECT PARAM_VALUE FROM APP_PARAMS WHERE PARAM_CODE = 'SYSTEM.MAX_COUNT'`. You type the rows, with **+ Add row** and **Remove**: **DB Name**, **DB Country** (a choice of the codes in **Settings › Countries**, `SG`, `VN`, `MY`, `ID`, `TH` by default, or **Regional** for all countries), **DB Table**, **Reference column** (the column the parameter is matched on), **Value column**, **Java call** (the method that reads the table, `Class.method`), **DB Parameter** (the code in the reference column) and **DB Configured value** (its value in the database). One row per parameter, database and country. The rows are kept in this browser only (the demo row `DEMO_DB`, Regional, `APP_PARAMS`, `PARAM_CODE`, `PARAM_VALUE`, `ParamUtil.getParam`, `SYSTEM.MAX_COUNT`, `100` until you change it); no database is connected, and for the time being the code is not searched for these parameters. The count on the sub-tab is the number of rows; **Copy** copies them tab-separated, and Export has them in the DB Config sheet.

**Components › Util** lists the classes of every `.java` file under a folder named `util` or `utils`, at any depth (its subfolders too; test files under `src/test` are left out; change the names in **Java files under folders**, separated by commas, and click **Map util**), with these columns: **Component** (the Spring `@Component("name")` value, also of `@Service`, `@Repository`, `@Controller`, `@Configuration` and `@Named`, which are shown next to it; a name in a constant is looked up in the repository; for a bare `@Component`, Spring's default name, the class name with a lower-case first letter (as it is when it starts with two capitals, like `AMLCheck`), marked *(default)*; **N/A** without one), **Country** (by a folder of the file, see *Countries*), **Class** (package and class name, tagged *Processor* when it implements Camel's `Processor` or `AsyncProcessor`, itself or through a parent class in the repository; of a file with several classes, the main one and any other that is a component or a Processor), **Java file** (the file name, linked to the class line) and **File path** (the folder the file is in). Sorted by Component; then the Processors without one, and the other classes last. A component name on two classes is marked *duplicate*, unless they are for different countries. **Copy** copies the list tab-separated. The list is saved in the browser (the **Util index**). Utils in a folder of another name, e.g. `remittance`: **Util** shows the folders with files named `…Processor.java`, `…Util.java`, `…Utils.java`, `…Utility.java` or `…Utilities.java` that the list does not cover, with their number; click **+ remittance (12)** to add one to its folders, or **+ all** for every such file. The folder boxes of all lists take folder names, names with `*` (`remit*`), folders in a row (`base/remittance`) and file names (`*Utils.java` in any folder, `base/*Utils.java` anywhere under one), separated by commas. For a folder that holds mostly other files, the button adds only those files, in that last form.

**The folder lists** (Endpoint to Processing under Endpoints; Service to Support under Components): one list per usual Enterprise folder, read from the code (no compiling, nothing sent anywhere): what each class is and what it does. Each list has its own folder box (a folder name at any depth of the path; `data/mapper` is `mapper` inside `data`; the same forms as the other lists), a **Map …** button (Stop while reading) and **Copy**; test files under `src/test` are left out. The tab of each list shows its rows.

| List | Folders to start with | Columns |
|---|---|---|
| Endpoints › Endpoint | `endpoint, endpoints` | as Processing |
| Endpoints › Router | `router, routers` | as Processing |
| Endpoints › Validator | `api/validator, validator, validators` | as Processing |
| Endpoints › Processing | `processing, processor, processors` | Class, Component (the bean name: `@Component("orders.submit")`, `@Service`, `@Named`, …, or Spring's default name, marked *(default)*), Used by (the Controller methods whose **Command** in the Controller list is this file: `OrderApiController.submit() POST /orders/submit`, linked to the method, with how it was found: *by @Component*, *by class name* or *by API path*; `—` when none leads here, e.g. a Command no handler or path names; the Controller list must be made, and the column follows it when it is made again), Type (interface, `@Component`, `@Service`, extends, implements), Methods (the public ones), Uses (fields that are `@Autowired`, `@Inject`, `@Resource` or `final`, and constructor parameters), Java file (linked to the class line), File path |
| Components › Service | `service, services` | as Processing |
| Components › DAO | `dao, data/mapper, mapper, repository` (`.java` and `.xml`) | Name, Type (`@Mapper`, `@Repository`, `extends JpaRepository<…>`, or *MyBatis XML*), Methods / SQL ids (an XML mapper's `<select>`, `<insert>`, `<update>`, `<delete>` ids, linked to their line), Tables (after FROM, JOIN, INTO, UPDATE, also in `@Select("…")`; a Spring Data repository's entity) |
| Components › Domain | `domain/entity, domain/repo, entity, entities` (`domain/dao` is in DAO, `domain/vo` in Model) | Class, Type, Fields / methods (the fields of an entity; the methods of a repository interface such as `domain/repo/OrderRepo`) |
| Components › Integration | `integration, client, clients, gateway` | Class, Type (with `@FeignClient`), Calls (`restTemplate.postForObject(…)`, `webClient.get(…)`, … and a Feign interface's `GET /path → method()`, linked to their line), URLs / settings (paths and URLs in strings, `${…}` keys), Uses |
| Components › Config | `config, configuration` | Class, Type, Beans (each `@Bean` method: its name or `@Bean("name")`, and type), Settings (`@ConfigurationProperties` prefix, `${…}` keys) |
| Components › Constants | `constants, constant` | Class, Constant, Value: one row per `static final` field (every field of an interface) and enum value |
| Components › Model | `model, vo, dto` | Class, Type (`@Entity`, `@Table(name = …)`, Lombok `@Data`, `@Value`, `@Builder`, record, enum), Fields |
| Components › Web | `filter(s), interceptor(s), aspect(s), handler(s), exception(s)` | as Processing |
| Components › Messaging & Jobs | `listener(s), event(s), job(s), consumer(s), producer(s)` | as Processing |
| Components › Support | `support` | as Processing |
| Components › Templates | `templates, template` (`.ftl` and `.vm`) | Template, Kind (FreeMarker or Velocity), Variables (the values it fills in: `${customer.name}`, `$order.id`; not its own `<#list … as x>`, `#foreach`, `<#assign>`, `#set` or macro parameter names), Includes (`<#include>`, `<#import>`, `#parse`, `#include`), Macros (`<#macro>`, `#macro`), each linked to its line; comments left out |

**How a file gets into a list** (the same rule for every list of Endpoints and Components): a list has (1) **every file of its natures**, wherever it is, also one that another list shows, and (2) the files in its folder box, **less those whose nature another list takes** (and this list is not meant for). So a well-named file is always in its list, and Check only flags one that you leave out by changing a folder box. The note of a list says how many came in by nature (*1 file in other folders, by its nature (DAO)*) and how many of its folders were left out (*1 file in these folders left out: its nature belongs to another list*: `integration/PaySendCommand.java` is in Processing, not in Integration). The folder boxes bring in the files with no nature of a list (`service/OrderTool.java` in Service).

| List | Takes every file of these natures | Also keeps, in its folders |
|---|---|---|
| API File | Api (names ending in `Api` only) | |
| Controller | Controller | |
| Endpoint | Endpoint | |
| Router | Router | |
| Validator | Validator | |
| Processing | Command, Processor | |
| Service | Service | |
| DAO | DAO, DAOImpl, Mapper, Mapper[XML], Mapper[Helper] | Repo |
| Domain | Repo | Data (the entities in `domain/entity`, `entity`, also in Model) |
| Integration | Integration, Generator | Processor, Config, Data |
| Config | Config, Resolver | |
| Constants | Constants | Constants[NA] |
| Model | Data | |
| Web | Filter, Interceptor, Aspect, Handler, Exception | |
| Messaging & Jobs | Listener, Producer, Consumer, Event, Job | |
| Support | Converter, Facade, Adapter, Provider, Manager, Wrapper, Strategy, Builder, Setup, Template (the `.java` classes) | |
| Templates | Template (the `.ftl` and `.vm` files) | |
| Util | Utils, Publisher | |

The class reader is a heuristic, not a Java compiler: it skips comments and the text of strings, then finds the class, its fields, methods and constructors by their braces and semicolons. Code it can't follow is counted in the list's note. In **Folders**, the Check filter also knows these lists: a `*Service.java` outside the Service folders (and not in a processing or integration folder), a `*Dao.java` outside the DAO folders, a `*Client.java` outside the Integration folders, or a `*Config.java` outside the Config folders is a file to check. **Export…** adds a sheet per list.

**Countries.** The country codes are in **Settings › Countries** (`sg=Singapore, vn=Vietnam, my=Malaysia, id=Indonesia, th=Thailand` to start with; add others as `hk=Hong Kong`, or just `hk` for the usual name; upper or lower case does not matter; `none` turns it off). A Java file is for one country when a folder in its path is named after it, by the code or the name: `com/acme/api/sg/PaymentApi.java` or `…/singapore/…` (the nearest folder counts). In the Enterprise Trace tab, the country traced is that of the API path typed (a code as a whole part of it: `/spl/sg/orders/submit` is SG), else that of the folder of the API File (else the Controller File); without either it is **Regional**.

**API, Controller and Command files for a country.** The same rule: `com/acme/api/sg/PaymentApi.java` is for SG, shown in **Country** of the API File and Controller lists; a file without such a folder is Regional. Of several files with the API method, Pull takes the regional ones before those for a country. A file for another country is used only when there is nothing else, and is marked *check it*. The Command follows the same order among the files of its class, e.g. `processing/impl/sg/PaymentCommand.java` and `processing/impl/PaymentCommand.java`; the country of the Controller file counts. The Controller list has to be scanned again once for this; until then Pull looks the files up itself.

**Util classes for a country.** The same rule: `com/acme/util/sg/LoanUtils.java` is for SG, shown in **Country** of the Util list; a file without such a folder is Regional.

The message under the API method collapses to one heading line with the gist of each part (e.g. *APIController: API File and Controller File filled in*): click it to **Expand** the details, again to **Hide** them. It starts hidden and then stays as you last left it; problems always open. **Pull from Bitbucket** needs the API method or path, or an API File or Controller File filled in.


**API path.** Typed in place of the method, it is looked up in the saved **Controller** list of the APIController box's repository (and its base), which keeps each method's path (the class's `@RequestMapping` and the method's mapping joined, e.g. `/orders/submit`). A context path at the start (`/spl/orders/submit`), `{variables}` (`/statements/{accountId}` for `/statements/123`) and a query string are allowed for. An exact match comes before one that matches the end of the path, the longest first; then the Controller for the API's country, then the regional one; then the repository traced before its base. More than one left: they are named and none is chosen. The method found is traced as if typed, its Controller fills an empty Controller File, and the API File is the one that Controller belongs to. The Flow table shows the mapping under the method (`POST /orders/submit · exact match`). A list made before this version has no paths: pull the repository in the Repository tab again.
An empty **API File** or **Controller File** is filled in by **Pull from Bitbucket**, from the **API File** and **Controller** lists of the Repository tab (saved in the browser like the others; pull the repository there first): the file whose **API Method** is the method typed, in the Project and Repository of the APIController box (and its base). Of several, the Controller that implements the API is used; when that leaves more than one, they are named and none is chosen. Without the lists, fill the files in yourself.

An empty **Command File** row is filled in from the **Controller** list as well: the row of the Controller File with the API method as its **API Method** gives the **Handler** (`@CommandHandler`, else `@MultipartHandler`), and the Command File is its **Command file**: the class with `@Component("orders.submit")` of that name, else the Java file of the class the name gives: `GetPaymentCommand` is `GetPaymentCommand.java`; a bean name such as `verifyHandler` is `VerifyHandler.java`. It is looked for in the `processing/impl` folder of the Controller (see below), then by its name in the whole repository and its bases; if several files have that name (and the same country, see *Countries*), none is chosen and they are listed. The list must have been made by this version: scan the repository once more if the Command is not found.

When you type another API method or path, the files the tool filled in (API, Controller and Command) are taken out at the next Pull and looked up again, so nothing of the previous method is pulled along. Files you typed in, or changed afterwards, are kept. With the API method emptied, they stay, and every method of the API file (else the Controller file) is a row.

### A repository that extends another one

When e.g. `spl-payments` is built on `spl-core`, pick `spl-payments` in the Repository tab and type `spl-core` in **Base repository** (`PROJECT/spl-core` when it is in another project). It is remembered per repository, in this browser. **Pull from Bitbucket** then scans `spl-core` first and `spl-payments` after it; untick **Scan the base first** to use the base's saved lists. A base can have a base of its own: set it on that repository.

- **Looking up**: the extending repository first, then its base. What both have (a component name, a class with the same package and name), the extending repository wins.
- **Lists**: the base's rows are shown too, tagged with its name, and greyed and marked *overridden* when the extending repository has its own (which is tagged *overrides spl-core*). Path constants, interfaces and parent classes are also read from the base.
- **Enterprise Trace tab**: Pull fills in API, Controller and Command files from either repository; a file of the base has its name next to the File title.

This goes by names only. It does not read the versions in `pom.xml` or Gradle files, and uses the default branch of the base.

### Pulled repositories and the offline copy

Every **Pull from Bitbucket** is kept while the page is open (at most 20, the newest first). They are listed at the top of the **Results** tab as **Pulled:** `spl-payments 8` `banking-api 51`, and a click shows that one again, with its Folders and lists. The files already read are not read again, so this needs no Bitbucket requests. Pull again to get the files fresh. Reloading the page forgets them: export them to keep them.

**Export…** saves each pulled repository of this Bitbucket URL as its own Excel file, `EnterpriseZline-banking-api-20261226-1030.xlsx`. Tick the repositories to export (all at first) and click **Download**; the browser may ask once to allow several downloads. Each file has one sheet per result, with a bold header row, filters and the header frozen:

| Sheet | What it holds |
|---|---|
| Summary | Repository, folder pulled, base repository, Bitbucket URL, when pulled and exported, and a row per sheet with its row count |
| Folders | Every file: File, Nature, In lists, Check, File path, Rule (as Folders › Copy, but all files) |
| Controller, API File, the layers, Util | The lists, with the columns of their **Copy** button, every row (no country filter) |
| DB Config | The rows of the DB Config reference table, as typed in this browser |
| Code | The text of each file read: File path, Part, Lines, Text. A file longer than 30,000 characters takes several rows (Part *1 of 3* …), as an Excel cell holds at most 32,767 |
| EnterpriseZline data (hidden) | What the page needs to load the file back: the list of all files and the lists as saved |

- **Also read the N code files not read yet** (ticked): before writing, reads every `.java`, `.xml`, `.vm`, `.ftl`, `.properties`, `.yml`, `.json`, `.sql`, `.xsd`, `.wsdl` file the lists did not need (not those under `src/test`), so Enterprise Trace can follow any class offline. Untick it for smaller files with only what the lists read; **Stop** stops the reading and exports nothing.
- To make each file's lists, the repositories are shown in turn (from the files already read) and the one shown before comes back at the end.
- The files hold the code of these repositories: keep them as safe as a checkout of them. `*.ecomz.json` (the earlier JSON form) is in `.gitignore`; do not commit the Excel files either (`*.xlsx` is ignored too).

**Settings › Offline copy › Load** reads these Excel files: select several at once, e.g. a repository and its base (an `.ecomz.json` file from an earlier version is read too). A repository loaded again replaces the one before. Its repositories show under **Results › Pulled** (tagged *offline*), its lists are used as if made here, its base repositories are set where none is, and an empty Bitbucket URL is filled in from it. The copy is kept until the page is reloaded or **Forget** is clicked. Enterprise Trace and Repository then read its repositories from it:

- **without a password**: from the copy (no login needed);
- **with a password**: from Bitbucket, and from the copy when Bitbucket can't be reached;
- **Work offline** ticked: only from the copy; Bitbucket is never asked.

The Enterprise Trace tab says so above the API (*offline copy: 2 repositories, working offline*), and after a Pull: *11 files from the offline copy (exported 26/12/2026, 10:30), as Bitbucket could not be reached.* A repository that is not in the copy says *… is not in the offline copy*, and a file that is listed but was exported without its text says to export again with the code files. The copy is of the default branch at the time of the export: a branch in a file URL is not minded.

## What you can enter

Each box's file URL (built from its parts, or typed/pasted) can be any of:
- A Bitbucket Server URL copied from the browser: `https://git.bank.com/projects/ENT/repos/enterprise-api/browse/src/main/java/.../PortfolioApi.java?at=refs/heads/develop`
- A Bitbucket Cloud URL: `https://bitbucket.org/<workspace>/<repo>/src/<branch>/<path>`
- A plain path inside that box's Project and Repository: `src/main/java/.../PortfolioApi.java`

## How the API method, API, Controller, Command and Validator are matched

- **API method → API, Controller**: the method of that name in the API file and in the Controller file (`processSubmitApi` in `PaymentApi` and `PaymentController`); only that method's section is shown. Overloads of the name are all shown. With no API method, each method of the API file (else the Controller file) is a row. A name in neither file gives no row.
- **Controller → Command, by `@CommandHandler`**: if the Controller method has `@CommandHandler(command = "SubmitApiCommand", validator = "SubmitApiValidator")` (on one line or several), that class is the Command: in the Controller list, the class whose `@Component` has that name (`@CommandHandler(command = "orders.submit")` and `@Component("orders.submit") class OrderSubmitCommand`), else the file of that class name. With no such file in the Controller list, it is first looked for in the same Project and Repository as the Controller, in the Controller's folder with the last `api` folder taken off and `processing/impl` added, as `<command>.java`: for a Controller in `/banking-api/src/main/java/com/api/`, the file `/banking-api/src/main/java/com/processing/impl/SubmitApiCommand.java`. (With no `api` folder in the path, `processing/impl` is just added.) If it is not there, the only file of that name in the repository and its bases is used. `@MultipartHandler(handler = "verifyHandler")` works the same way, with the class `VerifyHandler`. The **Command File** row of the APIController box is filled in with it; the Flow table shows `SubmitApiCommand (@CommandHandler; validator SubmitApiValidator)`, and the Command pane shows that whole class. Annotations inside comments are ignored.
- **Controller → Command, by API path**: when the handler's name finds no class (no `@Component` of that name, no file of that name), or the method has no `@CommandHandler` or `@MultipartHandler` at all, the Command is the class the Controller list found by the method's API path: `@RequestMapping("/orders")` and `@PostMapping("/refund")` make `/orders/refund`, the bean `orders.refund`, so `@Component("orders.refund") class OrderRefundCommand`. The list must have been made by this version. Flow shows `OrderRefundCommand (by API path: @Component orders.refund)` (with the handler's name before it when there is one).
- **Controller → Command, by calls** (no `@CommandHandler`): calls inside those Controller methods on a field or variable of the Command's class (e.g. `command.enquire(…)`, or `new PortfolioCommand(…).execute()`), looked up in the Command file.
- **Controller → Validator**: the `validator = "SubmitApiValidator"` of the same handler: from the Controller list (its **Validator** column: by `@Component`, else by class name in the Controller's `validator` folder first), else by class name in the repository and its bases, the files for the country traced first. It is pulled and shown in **APIController › Validator** (the whole class, its declaration marked), in the **Validator** column of Flow and as a box in the diagram. There is no Validator box: it is always found by itself.
- Static calls to the Command class (`ClassName.method(…)`) count too.

After **Pull from Bitbucket**, the results are in sub-tabs, some with a second row of sub-sub-tabs: **Process** (**Diagram**; **Flow**: the table) and **APIController** (**API**, **Controller**, **Command**, **Validator**). Click a tab or use the arrow keys; the last choices are remembered in the browser. A link to code (a diagram box) opens the tab that has that code. A tab with nothing pulled for it says so.

The diagram (**Process › Diagram**) draws the whole flow in one picture: a lane per layer (API method, API, Controller, Command, Validator; only for the files pulled), a box per method, and an arrow per step (hover for it). It reads as one chain: API method → API → Controller → Command (→ Controller when the API file was not pulled). Dotted arrows mean "implemented by" (API → Controller). The selected row's path is highlighted; click a box to select its row and jump to its code.

Below it, the **Flow** table lists the rows (Method, API, Controller, Command, Validator: the class and line of each method found, the class of the Command and Validator). Click a row (or use the arrow keys) to show its methods in the code panes: each pane shows only the matching method(s), from the comments and annotations above down to the closing `}`, with the declarations and the Command calls highlighted. **Show whole file** switches a pane to the complete file; **Copy** copies what the pane shows.

## Security

- **DB Config** connects to no database. Its rows (with the configured values you type) are kept in this browser's storage and go into Export; put no password in them.
- The server listens on `127.0.0.1` only. The password is held in the page's memory and passed through per request; it is never written to disk or browser storage.
- The API only accepts JSON requests from the EnterpriseZline page itself, so other websites open in your browser can't use it.
- A pasted file URL must be on the same host as the Bitbucket URL; others are rejected.

## Tests

`npm test`
