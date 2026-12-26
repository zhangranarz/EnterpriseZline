// Demo file for EnterpriseZline; not real code.
package com.example.app.model;

public record PaymentRequest(String orderId, BigDecimal amount, String currency) {
}
