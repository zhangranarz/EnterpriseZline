// Demo file for EnterpriseZline; not real code.
package com.example.app.api.validator;

@Component
public class OrderRequestValidator {
    private final MoneyUtils moneyUtils;

    public OrderRequestValidator(MoneyUtils moneyUtils) {
        this.moneyUtils = moneyUtils;
    }

    public void validate(PaymentRequest request) {
        if (request.getOrderId() == null) {
            throw new IllegalArgumentException("orderId is required");
        }
    }
}
