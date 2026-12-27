// Demo file for EnterpriseZline; not real code.
package com.example.app.utils;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

// In a utils folder, but a Gateway (the last word of its name, after Consumer): Integration, not Utils or Consumer.
@Component
public class OrderConsumerGateway {
    private final RestTemplate restTemplate;

    @Value("${order.consumer.url}")
    private String consumerUrl;

    public OrderConsumerGateway(RestTemplate restTemplate) {
        this.restTemplate = restTemplate;
    }

    public String notifyConsumer(String orderId) {
        return restTemplate.postForObject(consumerUrl, orderId, String.class);
    }
}
