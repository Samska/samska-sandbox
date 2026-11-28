-- SS-128: one optional category per Product, from a fixed set checked by the application and the database.
ALTER TABLE products ADD COLUMN category text;

ALTER TABLE products ADD CONSTRAINT products_category_known
    CHECK (category IS NULL OR category IN ('Bags', 'Kitchen', 'Home', 'Workshop'));

-- Back-fill the fixed example catalog by name; any other Product keeps no category until the administrator sets one.
UPDATE products SET category = 'Bags' WHERE name IN ('Canvas Market Tote', 'Canvas Rucksack');
UPDATE products SET category = 'Kitchen' WHERE name IN (
    'Stoneware Pour-Over Set', 'Linen Apron', 'Enamel Camp Mug', 'Walnut Serving Board', 'Enamel Kettle');
UPDATE products SET category = 'Home' WHERE name IN (
    'Arc Table Lamp', 'Terra Vessel', 'Linen Throw', 'Desk Clock', 'Bound Journal', 'Clay Planter', 'Oak Wall Shelf');
UPDATE products SET category = 'Workshop' WHERE name IN (
    'Workshop Workbench', 'Beech Hand Plane', 'Steel Tape Measure', 'Round Stool');
