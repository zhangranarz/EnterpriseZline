// Demo file for EnterpriseZline; not real code.
package com.example.app.vo;

@Value
@Builder
public class OrderVo {
    String id;
    BigDecimal amount;
    List<String> items;
}
