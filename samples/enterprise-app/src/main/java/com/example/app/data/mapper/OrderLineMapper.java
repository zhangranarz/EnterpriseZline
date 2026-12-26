// Demo file for EnterpriseZline; not real code.
package com.example.app.data.mapper;

@Repository
public interface OrderLineMapper extends JpaRepository<OrderLineEntity, Long> {
    List<OrderLineEntity> findByOrderId(String orderId);
}
