// Demo file for EnterpriseZline; not real code.
package com.example.app.utils;

import org.springframework.jdbc.core.JdbcTemplate;

public final class ParamUtil {
    private static JdbcTemplate jdbc;

    private ParamUtil() {
    }

    public static String getParam(String code) {
        return jdbc.queryForObject("SELECT PARAM_VALUE FROM APP_PARAMS WHERE PARAM_CODE = ?", String.class, code);
    }

    public static String getRetry() {
        return jdbc.queryForObject("SELECT PARAM_VALUE FROM APP_PARAMS WHERE PARAM_CODE = 'SYSTEM.RETRY'", String.class);
    }
}
