// Demo file for EnterpriseZline; not real code.
// The branch develop of enterprise-app (samples/_branches): the same Controller with one more method, hold.
package com.example.app.api;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/orders")
public class OrderApiController {
    // The Command is the bean named orders.submit: workflow/OrderSubmitCommand.java.
    @CommandHandler(command = "orders.submit", validator = "OrderRequestValidator")
    @PostMapping("/submit")
    public String submit(@RequestBody String body) {
        return body;
    }

    // No bean of this name: the file named OrderCheckProcessor.java. The validator is the bean named by a constant
    // (OrderCheckValidator.BEAN_ID), so it cannot be found by its name as a class.
    @CommandHandler(command = "OrderCheckProcessor", validator = "orders.check.validator")
    @PostMapping("/check")
    public String check(@RequestBody String body) {
        return body;
    }

    // No class is named CancelOrderCommand and no bean has that name: the Command is found by the API path,
    // /orders/cancel as the bean orders.cancel (workflow/OrderCancelCommand.java).
    @CommandHandler(command = "CancelOrderCommand")
    @PostMapping("/cancel")
    public String cancel(@RequestBody String body) {
        return body;
    }

    // No handler at all: the Command is the bean of the API path, orders.refund (workflow/OrderRefundCommand.java).
    @PostMapping("/refund")
    public String refund(@RequestBody String body) {
        return body;
    }

    // Only on develop: the Command is the bean of the API path, orders.hold (workflow/OrderHoldCommand.java, also only on develop).
    @PostMapping("/hold")
    public String hold(@RequestBody String body) {
        return body;
    }
}
