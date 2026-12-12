CREATE TABLE threads (
  id TEXT PRIMARY KEY NOT NULL,
  digest TEXT NOT NULL UNIQUE,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  role TEXT NOT NULL,
  topic TEXT NOT NULL,
  origin TEXT NOT NULL,
  turns INTEGER NOT NULL CHECK(turns BETWEEN 1 AND 12),
  messages TEXT NOT NULL CHECK(json_valid(messages))
);
CREATE INDEX threads_created ON threads(created);
