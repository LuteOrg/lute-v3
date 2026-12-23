-- Improve parent-to-child lookups during status synchronization.
CREATE INDEX IF NOT EXISTS idx_wordparents_parent
ON wordparents (WpParentWoID, WpWoID);
