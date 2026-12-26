// Demo file for EnterpriseZline; not real code.
package com.example.app.api;

import org.springframework.web.bind.annotation.*;

@RequestMapping("/orders")
public interface OrderApi {
    @GetMapping("/{id}")
    OrderVo getOrder(@PathVariable("id") String id);
}
