// Demo file for EnterpriseZline; not real code.
package com.example.app.api.validator;

// Its bean name is a constant: @Component(OrderCheckValidator.BEAN_ID) is the bean "orders.check.validator".
@Component(OrderCheckValidator.BEAN_ID)
public class OrderCheckValidator {
    public static final String BEAN_ID = "orders.check.validator";

    public void validate(String body) {
        if (body == null || body.isEmpty()) {
            throw new IllegalArgumentException("body is required");
        }
    }
}
