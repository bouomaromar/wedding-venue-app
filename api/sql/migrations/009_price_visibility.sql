-- Owners always enter a price range, but can hide it from couples.
-- Hidden prices are still used when a couple searches with a budget, so the
-- venue appears for budgets it fits; couples just see "Price on request".
ALTER TABLE venues
    ADD COLUMN show_price BOOLEAN NOT NULL DEFAULT TRUE;
