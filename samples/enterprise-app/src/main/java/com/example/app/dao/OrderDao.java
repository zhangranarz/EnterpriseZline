// Demo file for EnterpriseZline; not real code.
package com.example.app.dao;

@Mapper
public interface OrderDao {
    @Select("SELECT * FROM ORDERS WHERE ORDER_ID = #{id}")
    OrderEntity findById(String id);

    int insertOrder(OrderEntity order);
}
