// Demo file for EnterpriseZline; not real code.
package com.example.app.service;

public interface OrderService {
    String BEAN_ID = "orderService";
    String BEAN_ID_1 = "orderQueryService";

    OrderVo find(String id);

    void save(OrderVo order);
}
