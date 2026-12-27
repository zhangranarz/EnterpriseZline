// Demo file for EnterpriseZline; not real code.
package com.example.app.workflow.sg;

import org.springframework.stereotype.Component;

// A variant of orders.submit (its name and a dot in front): Enterprise Trace › Processing lists it in a tab of its own.
@Component("orders.submit.SGV1")
public class OrderSubmitSgV1Command {
    public void execute(String orderId, String channel) {
    }
}
