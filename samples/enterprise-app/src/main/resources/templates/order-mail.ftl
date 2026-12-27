<#-- Demo template for EnterpriseZline; not real content. -->
<#include "mail-header.ftl">
<p>Dear ${customer.name},</p>
<p>Your order ${order.id} is confirmed.</p>
<#list order.lines as line>
  <li>${line.sku} x ${line.qty}</li>
</#list>
<#macro total amount>
  <b>${amount}</b>
</#macro>
<@total amount=order.total/>
