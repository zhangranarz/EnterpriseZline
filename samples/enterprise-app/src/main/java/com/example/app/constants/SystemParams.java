// Demo file for EnterpriseZline; not real code.
package com.example.app.constants;

import com.example.app.utils.ParamUtil;

public final class SystemParams {
    private static final String TIMEOUT_KEY = "SYSTEM.TIMEOUT";

    public static final String MAX_COUNT = ParamUtil.getParam("SYSTEM.MAX_COUNT");
    public static final String TIMEOUT = ParamUtil.getParam(TIMEOUT_KEY);

    private SystemParams() {
    }
}
