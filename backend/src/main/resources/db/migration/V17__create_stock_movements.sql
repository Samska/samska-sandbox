-- SS-132: every change of a Product's stock (orders, cancellations, adjustments) is one append-only row,
-- written in the same transaction as the change itself. No foreign keys: the history outlives the Product
-- and the account, and the actor's name is looked up when the history is read.
CREATE TABLE stock_movements (
    movement_id BIGSERIAL PRIMARY KEY,
    product_id UUID NOT NULL,
    delta INTEGER NOT NULL,
    on_hand_after INTEGER NOT NULL,
    reason VARCHAR(200) NOT NULL,
    account_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT stock_movements_after_non_negative CHECK (on_hand_after >= 0),
    CONSTRAINT stock_movements_reason_present CHECK (length(btrim(reason)) > 0)
);

CREATE INDEX stock_movements_product ON stock_movements (product_id, movement_id DESC);

-- One global low-stock threshold to start with; a general key/value table keeps room for other settings.
CREATE TABLE store_settings (
    setting_key VARCHAR(50) PRIMARY KEY,
    int_value INTEGER NOT NULL
);

INSERT INTO store_settings (setting_key, int_value) VALUES ('low_stock_threshold', 5);
