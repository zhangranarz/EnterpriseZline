# Demo kit

Try EnterpriseZline without a real Bitbucket: a pretend Bitbucket serves the sample API, Controller and Command files in this folder.

## Start

1. In one window: `python tools/mock_bitbucket.py` (or your own `python.exe` with the full path). It listens on http://127.0.0.1:5199.
2. In another: start EnterpriseZline as usual (`start.cmd`, or `python server.py --open`).
3. **⚙ Settings**: click **Load** and choose `samples/demo-list.csv`, or type URL `http://127.0.0.1:5199`. Use any user ID and any password (the password `wrong` shows a failed login). Click **Log in**.

## Try a repository with a base

In **Repository**, pick `spl-payments`, type `spl-core` in **Base repository** and click **Pull from Bitbucket**. In **Enterprise**, type the API method `submitPayment`, leave the files empty (Repository `spl-payments` in the APIController box) and click **Pull from Bitbucket**: `SubmitController` is found in `spl-payments`, and `SubmitApi` and `SubmitPaymentCommand` in `spl-core`.

To try several bases: click **+ Add base** under `spl-core` and pick `enterprise-services`. The note says *Looked up in this order: spl-payments → spl-core → enterprise-services*; **↑** on the second row puts `enterprise-services` first. **Pull from Bitbucket** scans both bases before `spl-payments`.

## Try the Repository tab

In **Repository**, pick Repository `banking-api` and click **Pull from Bitbucket**: its 51 files are shown as a folder tree (`src/main/java/com/...` and `src/main/resources/routes/...`). **Components › Util** lists the three classes under `util/`: `maskAccount` is a component, `v2/RoundAmountProcessor` a Processor without a name (**N/A**), `MoneyUtils` neither. Above it, **+ remittance (3)** offers the folder `com/base/remittance`, which the list does not cover: click it and its two processors and `RemittanceDateUtil` are added; **+ common (1)** is there for `com/common/AmountUtil`. In the Enterprise tab, type the API method `processSubmitApi` (Repository `banking-api` in the APIController box, files empty) and click **Pull from Bitbucket**: the API File, Controller File and Command are filled in by themselves. Type `processor` in the filter to see only the two Processor classes; put `src/main/resources` in Path to scan just that folder.

## Try it in the Enterprise tab

Pull `ecomm-services` in **Repository** first (for its API File and Controller lists). Then, in the Enterprise tab, pick Repository `ecomm-services` in the APIController box and fill in its **Command File** row (Path `src/main/java/com/example/ecomm/enq/command`, File `CustomerPortfolioCommand`): this Controller calls its Command, so there is no `@CommandHandler` to find it by.

Then type an **API method** and click **Pull from Bitbucket**:

| API method | Flow row: API → Controller → Command |
|---|---|
| `getPortfolio` | `CustomerPortfolioApi` → `CustomerPortfolioController` (implements it) → `enquire()` |
| `savePortfolio` | → `update()` |
| `exportCsv` | → `holdings()` |
| `nothingHere` | none: no file in the lists has it |
| *(empty)* | every method of the API file, one row each (`getPortfolio`, `validate`, `savePortfolio`, `summary`, `removeHolding`, `exportCsv`) |

The diagram (**Process › Diagram**, the first tab of the results) draws the chain: API method → API → Controller → Command. With an empty API method, click a row in Flow, or a box, to highlight one path.

How the demo is wired: `CustomerPortfolioController implements CustomerPortfolioApi` and calls `CustomerPortfolioCommand`, whose methods each send one host request (the made-up service codes are in its `SERVICE_` constants). (`CustomerPortfolioEndpoint` is still in the folder, for the Repository lists.)

Also try:
- Type the API File yourself and clear the Controller File: the Controller column says *not pulled*, the API column still fills.
- `enterprise-app`: the usual Enterprise folders (`api`, `api/validator`, `config`, `constants`, `dao`, `data/mapper`, `domain/entity`, `domain/repo`, `endpoint`, `event`, `integration`, `model`, `parse`, `processing` with `processing/vn`, `reqresvo`, `request`, `service`, `support`, `utils` with `utils/sg`, `vo`, `web`, `workflow`, a MyBatis mapper under `resources/mapper` and two templates under `resources/templates`). Pull it in **Repository** and open **Results**: **Endpoints 18** (API File 1, Controller 4 (`api/OrderApiController.java`: `submit`, whose `@CommandHandler(command = "orders.submit")` is the bean `@Component("orders.submit")` of `workflow/OrderSubmitCommand.java`, *by @Component*, and `check`, whose `OrderCheckProcessor` is found *by class name* and whose `validator = "orders.check.validator"` is `api/validator/OrderCheckValidator.java`, *by @Component*: its name is the constant `BEAN_ID`; `cancel`, whose `CancelOrderCommand` is no bean and no file, and `refund`, with no handler at all: their Commands `workflow/OrderCancelCommand.java` and `workflow/OrderRefundCommand.java` are found *by API path*, `/orders/cancel` as `@Component("orders.cancel")` and `/orders/refund` as `@Component("orders.refund")`), Endpoint 1, Router 0, Validator 2, Processing 10 with `workflow/OrderSubmitCommand.java`, its variants `workflow/sg/OrderSubmitSgV1Command.java` and `workflow/sg/OrderSubmitSgV12Command.java` (`@Component("orders.submit.SGV1")` and `("orders.submit.SGV1.2")`, tagged **SG**), `workflow/OrderCheckProcessor.java`, `workflow/OrderCancelCommand.java`, `workflow/OrderRefundCommand.java`, `workflow/OrderArchiveCommand.java` (`@Component("orders.archive")`, which no Controller method uses) and `integration/PaySendCommand.java` (which leaves Integration: Processing takes Commands) by their Command and Processor natures; its **Used by** names the Controller method of each of the four `workflow` Commands mapped by a Controller, and `—` for the others) and **Components 42** (Service 3 (the interface `service/OrderService.java` with its constants `BEAN_ID` and `BEAN_ID_1`, the second tagged *no class*, and under it `service/impl/OrderServiceImpl.java`, bean `orderService` from `@Service(OrderService.BEAN_ID)`, and `service/impl/OrderServiceV11Impl.java`, bean `orderServiceV1.1` from `@Service(OrderService.BEAN_ID + "V1.1")`, which extends it, has its own `save(OrderVo)` and *inherits find(String) from OrderServiceImpl*; in Endpoints › Processing, the Uses of `processing/OrderProcessor.java` is `OrderService` → `OrderServiceImpl`, its field's name being that bean's name, and that of `processing/vn/VnOrderCommand.java` is `OrderService @orderServiceV1.1` → `OrderServiceV11Impl`, by its `@Qualifier(OrderService.BEAN_ID + "V1.1")`), DAO 5 with `parse/RequestDAO.java` and `parse/RequestMapper.java` by their DAO and Mapper natures, Domain 2, Integration 4 (with `utils/OrderConsumerGateway.java`: in a utils folder and with Consumer in its name, but it ends in Gateway, so it is Integration, *also: Consumer*, and in neither Util nor Messaging & Jobs), Config 4 with `support/MailProperties.java`, `workflow/EQConfigure.java` (ends in Configure) and `integration/PayClientConfig.java`, also in Integration, by their Config nature, Constants 5 (the two constants of `constants/OrderConstants.java` and the three of `constants/SystemParams.java`), Model 11 (`support/OrderFactory.java` and `workflow/EQErrorRoutePolicy.java` (names ending in Factory and Policy are Data), `reqresvo/ReqsVO.java`, `reqresvo/PayRequestBody.java`, `reqresvo/PayResponseBody.java`, `workflow/PayStatus.java` and `constants/OrderStatus.java` (both end in Status; the second leaves Constants), `request/RefundIn.java` (in a folder `request`) and `domain/entity/OrderEntity.java`, also in Domain, are picked by their Data nature), Web 2 (`web/AuthFilter.java` and `workflow/EQErrorHandle.java`, a Handler: it ends in Handle), Messaging & Jobs 1 (`event/OrderPlacedListener.java`), Support 0 (its folder's files are Data and Config: `support/OrderFactory.java` is in Model, `support/MailProperties.java` in Config), Templates 2 (`resources/templates/order-mail.ftl` and `order-sms.vm`), Util 3: with `utils/ParamUtil.java`). **DB Config 1**: the demo reference row (`DEMO_DB`, Regional, `APP_PARAMS`, `SYSTEM.MAX_COUNT` = `100`), until you change it. In **Folders**, `VnOrderCommand.java` is tagged **VN** and `SgDateHelper.java` **SG** (Utils by its name, a Helper, and by its folder).
- File `Missing` gives *File not found* in that pane; the password `wrong` gives *Bitbucket rejected the login*.

## @CommandHandler: the banking-api repository

Here the Command is not typed in: it is found from the Controller. Repository `banking-api` in each box:

| Box | Path | File(s) |
|---|---|---|
| APIController | `src/main/java/com/api` | API File `PaymentApi`, Controller File `PaymentController` (or leave both empty: found from the lists) |
| Command | *(leave empty)* | |

API method `processSubmitApi`: API and Controller `processSubmitApi()`. That Controller method has `@CommandHandler(command = "SubmitApiCommand", validator = "SubmitApiValidator")`, so `src/main/java/com/processing/impl/SubmitApiCommand.java` (the Controller's folder without `api`, plus `processing/impl`) is pulled, and the **Command File** row of the APIController box is filled in with it. Try `processCancelApi` too: its `@CommandHandler` is written over three lines and leads to `CancelApiCommand`. The validator `SubmitApiValidator` has no file in this demo: the **Validator** column says *not found*, and so does the status line.

## Branch and Skip folders: the enterprise-app repository

- Pull `enterprise-app` with the **Branch** empty: *Scanned DEMO/enterprise-app: 53 files. 2 files in skipped folders … left out*: `target/generated-sources/annotations/…/OrderSubmitCommand.java` (a copy left in a build folder) and `.idea/workspace.xml`. Empty **Settings › Skip folders** and pull again: 55 files, and Endpoints › Processing has `OrderSubmitCommand` twice; **Restore the usual folders** puts it right.
- Type `develop` in **Branch** and pull: *Scanned DEMO/enterprise-app @ develop: 54 files*; Endpoints › Processing also has `OrderHoldCommand` (`@Component("orders.hold")`, *Used by* `—`), a file only on that branch, and the links open the files `?at=refs/heads/develop`. Pulled shows *enterprise-app @ develop* next to *enterprise-app*. Branch `nope`: *Not found: DEMO/enterprise-app on branch nope*.
- With that develop scan, in the Enterprise tab type `develop` in the APIController box's **Branch** and trace `/orders/hold`: `hold()` (only on develop) and its Command `OrderHoldCommand`, *by API path*, both pulled from develop (the panes say *DEMO/enterprise-app @ develop*). With the Branch empty, `hold` is *No method hold()…*, and the message says the Controller list was made on branch develop.
- The mock serves a branch from `samples/_branches/<repository>/<branch>/`: its files over those of the repository (`main` and `master` are the repository itself; any other branch is not found).

## API path and Validator: the enterprise-app repository

Pull `enterprise-app` in **Repository**. In the Enterprise tab, pick Repository `enterprise-app` in the APIController box, leave the files empty, and type:

| API method or path | Result |
|---|---|
| `submit` | Controller `OrderApiController` (it implements no API interface), Command `OrderSubmitCommand` (its `@Component("orders.submit")`), Validator `OrderRequestValidator` from `api/validator`: shown in **APIController › Validator** and as a box in the diagram |
| `/orders/submit` | the same, found by the path: `POST /orders/submit · exact match` under the method in Flow |
| `https://gw.example.com/spl/orders/check?x=1` | `check()`: `POST /orders/check · matches the end`; Command `OrderCheckProcessor`, Validator `OrderCheckValidator` (its `@Component(OrderCheckValidator.BEAN_ID)` is `orders.check.validator`) |
| `/orders/cancel` | `cancel()`: its `@CommandHandler(command = "CancelOrderCommand")` names no class, so the Command is `OrderCancelCommand`, *by API path* (`@Component("orders.cancel")`). Its `execute()` looks up `OrderService` by `BeanLocator.getService(OrderService.BEAN_ID + "V1.1")`, so Processing has two more tabs: `→ OrderServiceV11Impl.find() · OrderServiceImpl` (inherited) and `→ OrderServiceV11Impl.save()` |
| `/orders/refund` or `refund` | `refund()` has no handler: Command `OrderRefundCommand`, *by API path* (`@Component("orders.refund")`) |
| `/orders/submit` (Processing) | three tabs: `orders.submit` (`OrderSubmitCommand`), then its variants `orders.submit.SGV1` and `orders.submit.SGV1.2` (both **SG**), each with its own `execute()` marked. The first has a summary, its rules and a comment above each line of `execute()` (**Comments**): *If orderId is missing or empty:*, *Calls orderDao.findById(orderId); keeps the result as order*, *For each item in order.items:*, … |
| `/orders/archive` | no Controller method is mapped to it, but **Processing** (opened by itself) has `OrderArchiveCommand`, `@Component("orders.archive")`, its `execute()` marked |
| `/orders/nothing` | *No method found for this API path*; the message names the path |

In **banking-api**, `/spl-banking/statements/123` finds `listStatements()` (`GET /statements/{accountId}`, written on the interface `StatementContract`).
