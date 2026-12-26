// Demo file for EnterpriseZline; not real code.
package com.example.app.constants;

public enum OrderStatus {
    NEW("N"),
    PAID("P"),
    CANCELLED("C");

    private final String code;

    OrderStatus(String code) {
        this.code = code;
    }
}
