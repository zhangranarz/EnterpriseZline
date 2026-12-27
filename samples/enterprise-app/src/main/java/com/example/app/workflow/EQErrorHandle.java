// Demo file for EnterpriseZline; not real code.
package com.example.app.workflow;

public class EQErrorHandle {
    public String handle(Exception error) {
        return "failed: " + error.getMessage();
    }
}
