-- Starter pricing (BDT). The owner can change these from the admin panel.
INSERT INTO pricing_rules (vehicle_type, base_fare, per_km_rate, per_hour_wait, minimum_fare, labour_charge) VALUES
    ('MINI_PICKUP',   500.00, 30.00, 150.00,  800.00, 300.00),   -- ~1 ton (Tata Ace / Suzuki)
    ('SMALL_PICKUP',  800.00, 40.00, 200.00, 1200.00, 400.00),   -- ~1.5 ton
    ('MEDIUM_PICKUP', 1200.00, 55.00, 250.00, 1800.00, 400.00);  -- ~3 ton (Foton Aumark)

INSERT INTO vehicles (registration_no, vehicle_type, model, capacity_kg, bed_length_ft, covered, image_url) VALUES
    ('NARAIL-NA-11-0001', 'MINI_PICKUP',   'Tata Ace',      1000,  7.0, FALSE, NULL),
    ('NARAIL-NA-11-0002', 'SMALL_PICKUP',  'Mahindra Bolero', 1500, 8.5, FALSE, NULL),
    ('NARAIL-NA-14-0003', 'MEDIUM_PICKUP', 'Foton Aumark',  3000, 12.0, FALSE, NULL);
