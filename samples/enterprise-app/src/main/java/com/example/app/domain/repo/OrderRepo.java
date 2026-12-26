// Demo file for EnterpriseZline; not real code.
package com.example.app.domain.repo;

@Repository
public interface OrderRepo extends JpaRepository<OrderEntity, String> {
    List<OrderEntity> findByStatus(OrderStatus status);
}
