// Demo file for EnterpriseZline; not real code.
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

    // No bean of this name: the file named OrderCheckProcessor.java.
    @CommandHandler(command = "OrderCheckProcessor")
    @PostMapping("/check")
    public String check(@RequestBody String body) {
        return body;
    }
}
