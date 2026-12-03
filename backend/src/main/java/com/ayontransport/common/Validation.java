package com.ayontransport.common;

public final class Validation {
    /** Bangladeshi mobile number: 01[3-9]XXXXXXXX */
    public static final String BD_PHONE = "^01[3-9]\\d{8}$";
    public static final String BD_PHONE_MSG = "Enter a valid Bangladeshi mobile number (e.g. 01712345678)";

    private Validation() {}
}
