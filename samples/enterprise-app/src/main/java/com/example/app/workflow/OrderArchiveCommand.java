// Demo file for EnterpriseZline; not real code.
package com.example.app.workflow;

import org.springframework.stereotype.Component;

// No Controller method is mapped to /orders/archive: Enterprise Trace › Processing still finds this class by the API path.
@Component("orders.archive")
public class OrderArchiveCommand {
    public void execute(String orderId) {
    }

    public void undo(String orderId) {
    }
}
