// Demo file for EnterpriseZline; not real code.
package com.example.app.service.impl;

import com.example.app.service.OrderService;

@Service(OrderService.BEAN_ID + "V1.1")
public class OrderServiceV11Impl extends OrderServiceImpl {
    public OrderServiceV11Impl(OrderDao orderDao, StockGateway stockGateway) {
        super(orderDao, stockGateway);
    }

    @Override
    public void save(OrderVo order) {
        super.save(order);
    }
}
