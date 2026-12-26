// Demo file for EnterpriseZline; not real code.
package com.example.app.processing.vn;

@Component
public class VnOrderCommand {
    private final OrderService orderService;

    public VnOrderCommand(OrderService orderService) {
        this.orderService = orderService;
    }

    public void handle(PaymentRequest request) {
        orderService.placeOrder(request);
    }
}
