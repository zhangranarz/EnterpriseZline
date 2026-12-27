# Demo kit

Try EnterpriseZline without a real Bitbucket: a pretend Bitbucket serves the sample Route, Endpoint, API, Controller and Command files in this folder.

## Start

1. In one window: `python tools/mock_bitbucket.py` (or your own `python.exe` with the full path). It listens on http://127.0.0.1:5199.
2. In another: start EnterpriseZline as usual (`start.cmd`, or `python server.py --open`).
3. **⚙ Settings**: click **Load** and choose `samples/demo-list.csv`, or type URL `http://127.0.0.1:5199`. Use any user ID and any password (the password `wrong` shows a failed login). Click **Log in**.

## Try a repository with a base

In **Repository**, pick `spl-payments`, type `spl-core` in **Base repository** and click **Pull from Bitbucket**. In **Enterprise**, type `/spl/payments/submit`, put `SplPaymentEndpoint` (Path `src/main/java/com/spl/pay/endpoint`) in the Endpoint box and the route files in the Route box, and click **Pull from Bitbucket**: `SubmitApi` and `SubmitPaymentCommand` are found in `spl-core`. `limitCheck` is defined in `spl-core`, but its class `LimitProcessor` is in both: the one of `spl-payments` is shown.

Its routes also use templates: `payNotice.vm` is in both repositories (that of `spl-payments` is used), `splFooter.vm` only in `spl-core`, and `gone.vm` nowhere, so it is reported as not found.

## Try the Repository tab

In **Repository**, pick Repository `banking-api` and click **Pull from Bitbucket**: its 51 files are shown as a folder tree (`src/main/java/com/...` and `src/main/resources/routes/...`). **Components › Util** lists the three classes under `util/`: `maskAccount` is a component, `v2/RoundAmountProcessor` a Processor without a name (**N/A**), `MoneyUtils` neither. Above it, **+ remittance (3)** offers the folder `com/base/remittance`, which the list does not cover: click it and its two processors and `RemittanceDateUtil` are added; **+ common (1)** is there for `com/common/AmountUtil`. In the Enterprise tab, type API `/spl-banking/payments/submit`, put `PaymentEndpoint` (Path `src/main/java/com/api`) in the Endpoint box and Endpoint File `payment*` (Extension `.xml`, Path `src/main/resources/routes`) in the Route box, and click **Pull from Bitbucket**: `audit.write` is named as not found in the pulled files: add `routes/base/base-routes.xml` (it also defines beans the routes use) as a Reference File and pull again; then `common.trace` is named: add `routes/common/common-routes.xml` to follow it. Type `processor` in the filter to see only the two Processor classes; put `src/main/resources` in Path to scan just that folder.

## Try it in the Enterprise tab

Fill in the four boxes (Project `DEMO`, Repository `ecomm-services`):

| Box | Path | File(s) |
|---|---|---|
| Endpoint | `src/main/java/com/example/ecomm/enq` | File `CustomerPortfolioEndpoint` |
| Route | `src/main/resources/routes` | Endpoint File `portfolio-routes` (Extension `.xml`); Reference File empty |
| APIController | `src/main/java/com/example/ecomm/enq/controller` | API File `CustomerPortfolioApi`, Controller File `CustomerPortfolioController` |
| Command | `src/main/java/com/example/ecomm/enq/command` | File `CustomerPortfolioCommand` |

Then type an **API** and click **Pull from Bitbucket**:

| API | Flow rows: Endpoint → API → Controller (→ Command) |
|---|---|
| `/spl-banking/enq/customer/portfolio/12345` | `getPortfolio()` → `getPortfolio()` → `getPortfolio()` → `enquire()`; and `updatePortfolio()` (POST) → `validate()`, `savePortfolio()` → `validate()`, `savePortfolio()` → `update()` |
| `/enq/customer/overview` | `summary()` → `summary()` → `summary()`, exact match |
| `/enq/customer/portfolio/12345/export` | `exportPortfolio()` → `exportCsv()` → `exportCsv()` (the names differ along the way) |
| `/enq/customer/unknown` | none: the whole Endpoint file is shown |
| *(empty)* | every mapping in the Endpoint |

The diagram (**Process › Diagram**, the first tab of the results) draws both rows: Request → Endpoint → route → API → Controller → Command. Click a row in Flow, or a box, to highlight one path.

`portfolio-routes.xml` is a Camel-style route file: each `<route>` starts `from` `direct:ecomm.portfolio_<Endpoint method>`. So the GET row's route is `ecomm.portfolio.get` (`_getPortfolio`) and the POST row's `ecomm.portfolio.update` (`_updatePortfolio`); the Route pane shows only the selected row's `<route>` section. `_getPortfolioHistory` and a commented-out route are deliberately not matched. (`gateway-routes.xml` is an older path-pattern style file, used when no route matches by name.)

How the demo is wired: the Endpoint holds a `CustomerPortfolioApi portfolioApi` field and calls it; `CustomerPortfolioController implements CustomerPortfolioApi` and calls `CustomerPortfolioCommand`, whose methods each send one host request (the made-up service codes are in its `SERVICE_` constants). (The Endpoint and Controller also call `PortfolioRequestValidator` and `PortfolioResponseBuilder`; they have no box in the page.) GET is matched to the API and Controller methods by its own name, `getPortfolio` (*(same name)* in the Flow table); the POST's `updatePortfolio` has no method of that name there, so the calls it makes are followed instead and reach two methods; the Endpoint's `audit.log(...)` calls are not counted, because `audit` is neither the API nor the Controller.

Also try:
- Clear the Controller File: the Controller column says *not pulled*, the API column still fills.
- `enterprise-app`: the usual Enterprise folders (`api`, `api/validator`, `config`, `constants`, `dao`, `data/mapper`, `domain/entity`, `domain/repo`, `endpoint`, `event`, `integration`, `model`, `parse`, `processing` with `processing/vn`, `reqresvo`, `request`, `service`, `support`, `utils` with `utils/sg`, `vo`, `web`, `workflow`, a MyBatis mapper under `resources/mapper` and two templates under `resources/templates`). Pull it in **Repository** and open **Results**: **Endpoints 14** (API File 1, Controller 2 (`api/OrderApiController.java`: `submit`, whose `@CommandHandler(command = "orders.submit")` is the bean `@Component("orders.submit")` of `workflow/OrderSubmitCommand.java`, *by @Component*, and `check`, whose `OrderCheckProcessor` is found *by class name*), Endpoint 1, Router 0, Validator 1, Model 9: `reqresvo/ReqsVO.java`, `reqresvo/PayRequestBody.java`, `reqresvo/PayResponseBody.java`, `workflow/PayStatus.java` and `constants/OrderStatus.java` (both end in Status; the second leaves Constants), `request/RefundIn.java` (in a folder `request`) and `domain/entity/OrderEntity.java`, also in Domain, are picked by their Data nature) and **Components 36** (Processing 5 with `workflow/OrderSubmitCommand.java`, `workflow/OrderCheckProcessor.java` and `integration/PaySendCommand.java` (which leaves Integration: Processing takes Commands) by their Command and Processor natures, Service 2, DAO 5 with `parse/RequestDAO.java` and `parse/RequestMapper.java` by their DAO and Mapper natures, Domain 2, Integration 3, Config 4 with `support/MailProperties.java`, `workflow/EQConfigure.java` (ends in Configure) and `integration/PayClientConfig.java`, also in Integration, by their Config nature, Constants 5 (the two constants of `constants/OrderConstants.java` and the three of `constants/SystemParams.java`), Web 2 (`web/AuthFilter.java` and `workflow/EQErrorHandle.java`, a Handler: it ends in Handle), Messaging & Jobs 1 (`event/OrderPlacedListener.java`), Support 2 (`support/OrderFactory.java` and `workflow/EQErrorRoutePolicy.java`, a Policy), Templates 2 (`resources/templates/order-mail.ftl` and `order-sms.vm`), Util 3: with `utils/ParamUtil.java`). **DB Config 4**, with the demo table row: `SYSTEM.MAX_COUNT` and `SYSTEM.TIMEOUT` (the second through the constant `TIMEOUT_KEY`) by `ParamUtil.getParam()` in `constants/SystemParams.java`, and the two SQL statements of `utils/ParamUtil.java` (`PARAM_CODE = 'SYSTEM.RETRY'`, and `PARAM_CODE = ?`). In **Folders**, `VnOrderCommand.java` is tagged **VN** and `SgDateHelper.java` **SG** (a Helper by its name, in the Util list by its folder).
- `enterprise-services`, Path `src/main/java/com/example/enterprise`, File `AccountBalanceResource` in the Endpoint box (APIController files cleared), API `/accounts/123-456/balance`: a JAX-RS example.
- File `Missing` gives *File not found* in that pane; the password `wrong` gives *Bitbucket rejected the login*.

## @CommandHandler: the banking-api repository

Here the Command is not typed in: it is found from the Controller. Repository `banking-api` in each box:

| Box | Path | File(s) |
|---|---|---|
| Endpoint | `src/main/java/com/api` | File `PaymentEndpoint` |
| Route | `src/main/resources/routes` | Endpoint File `payment-routes` (Extension `.xml`); Reference File empty |
| APIController | `src/main/java/com/api` | API File `PaymentApi`, Controller File `PaymentController` |
| Command | *(leave empty)* | |

API `/spl-banking/payments/submit`: Endpoint `processSubmitApi()` → route `payments.submit` → API and Controller `processSubmitApi()` *(same name)*. That Controller method has `@CommandHandler(command = "SubmitApiCommand", validator = "SubmitApiValidator")`, so `src/main/java/com/processing/impl/SubmitApiCommand.java` (the Controller's folder without `api`, plus `processing/impl`) is pulled, and the Command box is filled in with it. Try `/spl-banking/payments/cancel/77` too: its `@CommandHandler` is written over three lines and leads to `CancelApiCommand`.

### Several Route files: `payment*`

In the same setup, put `payment*` as the Endpoint File (Extension `.xml`). The routes folder holds `payment-routes.xml`, `payment-spl-1.1.xml`, `payment-v-1.1.xml` and `refund-routes.xml`; the first three are pulled, `refund-routes.xml` is left out. With API `/spl-banking/payments/submit` each file has a route for `processSubmitApi` (`payments.submit`, `payments.spl.submit`, `payments.v1.submit`), so the Route pane shows three tabs with `1` each. With `/spl-banking/payments/cancel/77`, `payment-v-1.1.xml` has no cancel route: its tab shows `0`, and is hidden while **Hide files without a route** is ticked ("1 hidden").

The **Route flow** card for the submit row then shows how `payments.submit` runs: `log`, a call to `direct:payments.validate` (followed: a `doTry` with a `doCatch` for `IllegalArgumentException` that sets HTTP 400 and stops), then a `choice`: when the `channel` header is `SPL` it goes to `direct:payments.spl_processSubmitApi` (followed into `payment-spl-1.1.xml`, which calls `direct:spl.audit` there), otherwise to `bean:paymentController?method=processSubmitApi` (linked to the Controller method). The audit route's `seda:audit.write` has no route in the payment files, and is marked *not found*. Now put `base-routes` as the **Reference File**, with its own Path `src/main/resources/routes/base`: `seda:audit.write` is found in `base-routes.xml` by its `<from uri>`, and the `direct:base.mask` it calls is found by route id (the `base.mask` route starts with another uri); the Reference list shows 5 of 6 found: `base.mask` calls `direct:common.trace`, which is in another folder. Click **+ Reference File** and fill in Path `src/main/resources/routes/common`, File `common-routes`: pull again, and all 6 are found.

`base-routes.xml` also defines three Spring beans (`<beans:bean id class>`). The steps that use them (`<process ref="paymentRequestCheck"/>`, `bean:auditService?method=write`, and `bean:validateSubmitProcessor` in `payment-v-1.1.xml`) get a **→ class** link, and the classes are pulled from `src/main/java/com/base/...` into the **Processor** pane (the class line and `process()` or `write()`). Two steps of `payment-v-1.1.xml` use beans that no XML defines, `bean:fraudScore` and `<process ref="amlCheckProcessor"/>`: the Processor list that found them as `@Component` classes is gone, so they are shown as not found (only classes under `util/`, in the Util index, are looked up that way).
