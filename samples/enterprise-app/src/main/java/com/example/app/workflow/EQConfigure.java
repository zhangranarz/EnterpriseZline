// Demo file for EnterpriseZline; not real code.
package com.example.app.workflow;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class EQConfigure {
    @Bean
    public String eqQueueName() {
        return "demo.queue";
    }
}
