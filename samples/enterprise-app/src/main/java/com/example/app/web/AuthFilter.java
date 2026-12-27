// Demo file for EnterpriseZline; not real code.
package com.example.app.web;

public class AuthFilter {
    public boolean allow(String token) {
        return token != null;
    }
}
