// Demo file for EnterpriseZline; not real code.
package com.example.app.service.impl;

@Service
@Transactional
public class OrderServiceImpl implements OrderService {
    private final OrderDao orderDao;
    private final StockGateway stockGateway;

    public OrderServiceImpl(OrderDao orderDao, StockGateway stockGateway) {
        this.orderDao = orderDao;
        this.stockGateway = stockGateway;
    }

    @Override
    public OrderVo find(String id) {
        return OrderVo.of(orderDao.findById(id));
    }

    @Override
    public void save(OrderVo order) {
        stockGateway.reserve(new Reservation(order.getId()));
    }
}
