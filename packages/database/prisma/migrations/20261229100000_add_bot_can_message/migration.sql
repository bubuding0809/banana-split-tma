-- Whether the bot can message this person. NULL: not known yet.
ALTER TABLE "User" ADD COLUMN "botCanMessage" BOOLEAN;

-- What the last message of the bot to each person says about it. This reads
-- only what is saved here, so nobody gets a message. People without one stay
-- NULL until they open the app, start the bot or are sent a message.
UPDATE "User" u
SET "botCanMessage" = last."arrived"
FROM (
  SELECT DISTINCT ON (d."userId")
    d."userId",
    d."status" <> 'FAILED' AS "arrived"
  FROM "BroadcastDelivery" d
  JOIN "Broadcast" b ON b."id" = d."broadcastId"
  WHERE d."status" IN ('SENT', 'EDITED', 'RETRACTED')
    OR (
      d."status" = 'FAILED'
      AND (d."error" LIKE '%403: Forbidden%' OR d."error" LIKE '%chat not found%')
    )
  ORDER BY d."userId", b."createdAt" DESC, "arrived" DESC
) last
WHERE last."userId" = u."id";
