INSERT INTO "users" ("email", "password", "is_admin", "measurements_used", "measurements_limit", "created_at", "updated_at")
VALUES (
  'demo@roofm8.com',
  'd3ad9315b7be5dd53b31a273b3b3aba5defe700808305aa16a3062b76658a791',
  1,
  0,
  10,
  NOW(),
  NOW()
)
ON CONFLICT ("email") DO UPDATE SET is_admin = 1;
