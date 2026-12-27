// Demo file for EnterpriseZline; not real code.
package com.example.app.integration;

@Configuration
public class PayClientConfig {
    @Value("${pay.client.timeout:5000}")
    private int timeout;
}
