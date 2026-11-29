-- SS-134: discount codes. A code is stored in capitals; "used_count" counts the Orders that used it and is
-- only ever raised by a conditional UPDATE, so concurrent Orders cannot pass the limit.
CREATE TABLE discount_codes (
    code TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    value NUMERIC(10, 2) NOT NULL,
    expires_on DATE,
    usage_limit INTEGER,
    used_count INTEGER NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT discount_codes_kind CHECK (kind IN ('PERCENT', 'FIXED')),
    CONSTRAINT discount_codes_value_positive CHECK (value > 0),
    CONSTRAINT discount_codes_percent_max CHECK (kind <> 'PERCENT' OR value <= 100),
    CONSTRAINT discount_codes_limit_positive CHECK (usage_limit IS NULL OR usage_limit >= 1),
    CONSTRAINT discount_codes_used_non_negative CHECK (used_count >= 0),
    CONSTRAINT discount_codes_code_format CHECK (code ~ '^[A-Z0-9]{3,20}$')
);

-- The Cart remembers the code the buyer applied.
ALTER TABLE cart ADD COLUMN discount_code TEXT;

-- An Order stores the code and the amount taken off; "total" is what was to be paid, after the discount.
ALTER TABLE orders ADD COLUMN discount_code TEXT;
ALTER TABLE orders ADD COLUMN discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0;
