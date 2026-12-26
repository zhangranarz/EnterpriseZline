// Demo file for EnterpriseZline; not real code.
package com.example.app.domain.entity;

@Entity
@Table(name = "ORDERS")
@Data
public class OrderEntity {
    private static final long serialVersionUID = 1L;
    @Id
    private String orderId;
    private OrderStatus status;
    private BigDecimal amount;
}
