// Demo file for EnterpriseZline; not real code.
package com.example.app.workflow;

import org.springframework.stereotype.Component;

// Its bean name is the API path of the Controller method with "/" as ".": /orders/refund.
@Component("orders.refund")
public class OrderRefundCommand {
    public void execute(String orderId) {
    }
}
