-- SS-133: a Product may have several images, ordered. The first one (position 1) is the primary image;
-- making an image primary means moving it to the front, and removing the primary promotes the next one.
-- Existing rows keep position 1, so every Product keeps its image as the primary.
ALTER TABLE product_media DROP CONSTRAINT product_media_pkey;
ALTER TABLE product_media ADD COLUMN position INTEGER NOT NULL DEFAULT 1;
ALTER TABLE product_media ADD CONSTRAINT product_media_pkey PRIMARY KEY (media_id);
ALTER TABLE product_media ADD CONSTRAINT product_media_position_positive CHECK (position >= 1);
-- Deferred, so a reorder can rewrite all positions in one transaction without tripping over itself.
ALTER TABLE product_media ADD CONSTRAINT product_media_position_unique
    UNIQUE (product_id, position) DEFERRABLE INITIALLY DEFERRED;
