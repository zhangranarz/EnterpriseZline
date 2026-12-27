// Demo file for EnterpriseZline; not real code.
package com.example.app.workflow;

public class EQErrorRoutePolicy {
    private final EQErrorHandle errorHandle = new EQErrorHandle();

    public boolean stopOnError(Exception error) {
        return errorHandle.handle(error).startsWith("failed");
    }
}
