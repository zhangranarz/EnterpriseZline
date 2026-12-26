// Demo file for EnterpriseZline; not real code.
package com.example.app.config;

@Configuration
@ConfigurationProperties(prefix = "app.orders")
public class AppConfig {
    @Value("${payment.timeout:30}")
    private int timeout;

    @Bean
    public RestTemplate restTemplate() {
        return new RestTemplate();
    }

    @Bean("orderExecutor")
    public Executor executor(@Value("${orders.threads}") int threads) {
        return Executors.newFixedThreadPool(threads);
    }
}
