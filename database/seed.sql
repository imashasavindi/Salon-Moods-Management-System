-- Demonstration catalogue; accounts are created privately by the demo launcher.
USE salon_moods_portfolio;
-- Insert Service Categories
INSERT INTO service_categories (id, name, description) VALUES
(1, 'Haircuts', 'Standard and creative haircuts'),
(2, 'Hair Coloring', 'Full color, highlights, and touch-ups'),
(3, 'Hair Treatments', 'Keratin, relaxing, and scalp treatments'),
(4, 'Bridal', 'Bridal dressing and makeup');

-- Insert Services
INSERT INTO services (category_id, name, description, price, duration_minutes, is_active) VALUES
(1, 'Ladies Trim', 'Basic hair trim', 1500.00, 30, TRUE),
(1, 'Style Cut & Blow Dry', 'Full style cut and blow dry', 3500.00, 60, TRUE),
(2, 'Full Head Color', 'Complete color transformation', 8000.00, 120, TRUE),
(2, 'Highlights', 'Partial or full highlights', 6500.00, 90, TRUE),
(3, 'Keratin Treatment', 'Smoothing keratin treatment', 12000.00, 180, TRUE),
(4, 'Bridal Dressing (Normal)', 'Full bridal dressing and makeup', 35000.00, 180, TRUE);

-- Insert Promotions
INSERT INTO promotions (name, description, discount_type, discount_value, start_date, end_date, is_active) VALUES
('Summer Special', '20% off all hair coloring', 'percentage', 20.00, '2026-06-01', '2026-12-31', TRUE),
('First Visit Discount', 'Rs. 500 off your first haircut', 'fixed', 500.00, '2026-01-01', '2026-12-31', TRUE);

-- Insert Bridal Packages
INSERT INTO bridal_packages (name, description, price, is_active) VALUES
('Silver Bridal Package', 'Hair, makeup, and dressing for bride only', 30000.00, TRUE),
('Gold Bridal Package', 'Hair, makeup, dressing for bride and 2 bridesmaids', 50000.00, TRUE);

