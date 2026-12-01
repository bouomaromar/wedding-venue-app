-- Emails: one account per email whatever the capitals, and proof that the
-- person owns the inbox.
--
-- 1. The database itself now refuses "Omar@gmail.com" next to "omar@gmail.com".
--    The API already lowercases emails; this also covers seed scripts, SQL by
--    hand and any future code that forgets. Emails must be stored lowercase
--    with no spaces around them, and the existing UNIQUE(email) then means
--    unique ignoring capitals.
-- 2. New accounts must enter a 6-digit code sent to their email before they
--    can sign in (services/emailVerification.service.js). Accounts that exist
--    already count as verified, so nobody is locked out.

-- Stop with a clear message rather than guess which account to keep.
DO $$
DECLARE
    clashes TEXT;
BEGIN
    SELECT string_agg(DISTINCT lower(btrim(email)), ', ') INTO clashes
    FROM users
    WHERE lower(btrim(email)) IN (
        SELECT lower(btrim(email)) FROM users GROUP BY lower(btrim(email)) HAVING COUNT(*) > 1
    );
    IF clashes IS NOT NULL THEN
        RAISE EXCEPTION 'Some accounts share an email when capitals are ignored: %. Merge or delete the extra accounts, then run the migration again.', clashes;
    END IF;
END $$;

UPDATE users SET email = lower(btrim(email)) WHERE email <> lower(btrim(email));

ALTER TABLE users
    ADD CONSTRAINT users_email_lowercase CHECK (email = lower(btrim(email)));

-- NULL until the person enters the code from their email
ALTER TABLE users ADD COLUMN email_verified_at TIMESTAMPTZ;
UPDATE users SET email_verified_at = created_at;

-- At most one live code per account. Only a hash of the code is stored, so a
-- copy of the database doesn't reveal codes that are still valid.
CREATE TABLE email_verification_codes (
    user_id         UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    code_hash       TEXT NOT NULL,
    expires_at      TIMESTAMPTZ NOT NULL,
    attempts        INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    sent_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
