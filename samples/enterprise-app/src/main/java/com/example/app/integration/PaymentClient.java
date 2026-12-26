// Demo file for EnterpriseZline; not real code.
package com.example.app.integration;

@Component
@RequiredArgsConstructor
public class PaymentClient {
    private final RestTemplate restTemplate;

    @Value("${payment.base-url}")
    private String baseUrl;

    public PaymentResult charge(PaymentRequest request) {
        return restTemplate.postForObject(baseUrl + "/payments", request, PaymentResult.class);
    }

    public void refund(String id) {
        restTemplate.delete(baseUrl + "/payments/{id}", id);
    }
}
