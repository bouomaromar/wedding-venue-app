-- Review details on venues:
--   rejection_reason  why an admin rejected it, shown to the owner so they
--                     can fix it and resubmit (cleared when approved or resubmitted)
--   reviewed_at / reviewed_by  when and by which admin it was last approved or rejected

ALTER TABLE venues
    ADD COLUMN rejection_reason TEXT,
    ADD COLUMN reviewed_at TIMESTAMPTZ,
    ADD COLUMN reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL;

-- venues rejected before this migration get a placeholder reason
UPDATE venues
SET rejection_reason = 'Rejected before reasons were recorded. Edit and save the venue to resubmit it.'
WHERE status = 'rejected';

-- a rejected venue always says why; other statuses never carry an old reason
ALTER TABLE venues
    ADD CONSTRAINT chk_venues_rejection_reason
    CHECK ((status = 'rejected') = (rejection_reason IS NOT NULL));
