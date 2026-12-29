// Demo file for EnterpriseZline; not real code.
package com.example.app.processing.vn;

import com.example.app.service.OrderService;

@Component
public class VnOrderCommand {
    private final OrderService orderService;

    public VnOrderCommand(@Qualifier(OrderService.BEAN_ID + "V1.1") OrderService orderService) {
        this.orderService = orderService;
    }

    public void handle(PaymentRequest request) {
        orderService.placeOrder(request);
    }
}
