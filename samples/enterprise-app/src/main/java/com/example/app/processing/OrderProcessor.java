// Demo file for EnterpriseZline; not real code.
package com.example.app.processing;

@Component
public class OrderProcessor {
    @Autowired
    private OrderService orderService;
    @Autowired
    private PaymentClient paymentClient;

    public void process(OrderVo order) {
        orderService.save(order);
        paymentClient.charge(new PaymentRequest(order.getId(), order.getAmount(), "SGD"));
    }

    private void audit(String id) {
    }
}
