package com.ayontransport.pricing;

public enum VehicleType {
    MINI_PICKUP("Mini Pickup (~1 ton)", "মিনি পিকআপ (~১ টন)"),
    SMALL_PICKUP("Small Pickup (~1.5 ton)", "ছোট পিকআপ (~১.৫ টন)"),
    MEDIUM_PICKUP("Medium Pickup (~3 ton)", "মাঝারি পিকআপ (~৩ টন)");

    private final String labelEn;
    private final String labelBn;

    VehicleType(String labelEn, String labelBn) {
        this.labelEn = labelEn;
        this.labelBn = labelBn;
    }

    public String labelEn() { return labelEn; }
    public String labelBn() { return labelBn; }
}
