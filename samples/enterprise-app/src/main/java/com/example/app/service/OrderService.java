// Demo file for EnterpriseZline; not real code.
package com.example.app.service;

public interface OrderService {
    OrderVo find(String id);

    void save(OrderVo order);
}
