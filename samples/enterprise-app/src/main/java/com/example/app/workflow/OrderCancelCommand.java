// Demo file for EnterpriseZline; not real code.
package com.example.app.workflow;

import com.example.app.service.OrderService;
import com.example.app.support.BeanLocator;
import org.springframework.stereotype.Component;

// Its bean name is the API path of the Controller method with "/" as ".": /orders/cancel.
@Component("orders.cancel")
public class OrderCancelCommand {
    public OrderVo execute(String orderId) {
        // The service is looked up by its bean name, not injected.
        OrderService service = (OrderService) BeanLocator.getService(OrderService.BEAN_ID + "V1.1");
        OrderVo order = service.find(orderId);
        order.setStatus("CANCELLED");
        service.save(order);
        return order;
    }
}
