-- JANEIRO27, the coupon of January 2027's campaign: one free month for a page that never paid, once a
-- page, for up to 500 pages, until 31/01/2027 is over in Brasília (2027-02-01 03:00 UTC).
--
-- The one code written in this repository, which otherwise holds none: it is printed on bee-link's own
-- Instagram posts, so there is nothing to keep from whoever reads it here. Its limit and its last day
-- are what bound it.
--
-- Data only. A coupon of that code already made from the terminal is left as it is, and one switched
-- off later stays off: this runs once. The columns hold UTC wall time, as the API writes them.
INSERT INTO "platform_coupons" ("id", "code", "expiresAt", "maxRedemptions", "updatedAt")
VALUES (uuidv7(), 'JANEIRO27', TIMESTAMP '2027-02-01 03:00:00', 500, timezone('UTC', now()))
ON CONFLICT ("code") DO NOTHING;
