-- SS-135: a Product may offer variants (size and colour). Each variant has its own stock, kept in
-- stock_levels under the variant's ID, so the SS-132 history and adjustments work per variant unchanged.
CREATE TABLE product_variants (
    variant_id UUID PRIMARY KEY,
    product_id UUID NOT NULL REFERENCES products (product_id) ON DELETE CASCADE,
    size TEXT NOT NULL,
    colour TEXT NOT NULL,
    price_delta NUMERIC(10, 2) NOT NULL DEFAULT 0,
    position INTEGER NOT NULL,
    CONSTRAINT product_variants_size_not_blank CHECK (length(btrim(size)) > 0),
    CONSTRAINT product_variants_colour_not_blank CHECK (length(btrim(colour)) > 0)
);

-- The same size and colour cannot be offered twice for one Product, whatever the letter case.
CREATE UNIQUE INDEX product_variants_option_unique ON product_variants (product_id, lower(size), lower(colour));
CREATE INDEX product_variants_product ON product_variants (product_id, position);

-- Cart and Order lines record the chosen variant. Lines without one keep NULL, so existing rows are unaffected.
ALTER TABLE cart_items ADD COLUMN variant_id UUID;
ALTER TABLE cart_items ADD COLUMN variant_label TEXT;
ALTER TABLE cart_items DROP CONSTRAINT cart_items_product_unique;
CREATE UNIQUE INDEX cart_items_line_unique
    ON cart_items (owner_id, product_id, COALESCE(variant_id, '00000000-0000-0000-0000-000000000000'));

ALTER TABLE order_items ADD COLUMN variant_id UUID;
ALTER TABLE order_items ADD COLUMN variant_label TEXT;
