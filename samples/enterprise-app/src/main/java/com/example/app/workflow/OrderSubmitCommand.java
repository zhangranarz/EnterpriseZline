// Demo file for EnterpriseZline; not real code.
package com.example.app.workflow;

import com.example.app.constants.OrderStatus;
import com.example.app.dao.OrderDao;
import com.example.app.domain.entity.OrderEntity;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Component("orders.submit")
public class OrderSubmitCommand {
    private static final Logger log = LoggerFactory.getLogger(OrderSubmitCommand.class);
    private static final BigDecimal MAX_AMOUNT = new BigDecimal("50000");

    private final OrderDao orderDao;

    public OrderSubmitCommand(OrderDao orderDao) {
        this.orderDao = orderDao;
    }

    public void execute(String orderId) {
        if (orderId == null || orderId.isEmpty()) {
            throw new IllegalArgumentException("Order id is missing");
        }
        OrderEntity order = orderDao.findById(orderId);
        if (order.getAmount().compareTo(MAX_AMOUNT) > 0) {
            log.warn("Order {} is above the limit", orderId);
            order.setStatus(OrderStatus.CANCELLED);
        } else if (order.getItems().isEmpty()) {
            throw new IllegalStateException("Order has no items");
        } else {
            order.setStatus(OrderStatus.NEW);
        }
        List<String> skus = new ArrayList<>();
        int count = 0;
        for (String item : order.getItems()) {
            skus.add(item.trim());
            count++;
        }
        try {
            orderDao.insertOrder(order);
        } catch (RuntimeException e) {
            log.error("Could not save order {}", orderId, e);
            throw e;
        }
        log.info("Order {} submitted with {} items", orderId, count);
    }
}
