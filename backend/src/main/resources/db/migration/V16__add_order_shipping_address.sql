-- SS-130: the synthetic shipping address and an optional note are copied into the Order when it is placed.
-- Orders placed before this change have neither, so every column stays nullable; the address is all or nothing.
ALTER TABLE orders
    ADD COLUMN ship_name text,
    ADD COLUMN ship_line text,
    ADD COLUMN ship_city text,
    ADD COLUMN ship_postal_code text,
    ADD COLUMN ship_country text,
    ADD COLUMN note text;

ALTER TABLE orders ADD CONSTRAINT orders_ship_address_complete CHECK (
    (ship_name IS NULL AND ship_line IS NULL AND ship_city IS NULL AND ship_postal_code IS NULL
        AND ship_country IS NULL)
    OR (ship_name IS NOT NULL AND ship_line IS NOT NULL AND ship_city IS NOT NULL
        AND ship_postal_code IS NOT NULL AND ship_country IS NOT NULL));

ALTER TABLE orders ADD CONSTRAINT orders_ship_lengths CHECK (
    char_length(ship_name) <= 80 AND char_length(ship_line) <= 120 AND char_length(ship_city) <= 60
    AND char_length(ship_postal_code) <= 12 AND char_length(ship_country) <= 60 AND char_length(note) <= 200);
