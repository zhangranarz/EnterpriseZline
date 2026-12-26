// Demo file for EnterpriseZline; not real code.
package com.example.app.integration;

@FeignClient(name = "stock", url = "${stock.url}")
public interface StockGateway {
    @GetMapping("/stock/{sku}")
    StockLevel level(@PathVariable("sku") String sku);

    @PostMapping("/stock/reserve")
    void reserve(@RequestBody Reservation reservation);
}
