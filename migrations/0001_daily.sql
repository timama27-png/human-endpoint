-- Only count finite, server-selected categories. No request or person identifiers.
CREATE TABLE daily (
  day TEXT NOT NULL,
  cohort TEXT NOT NULL,
  source TEXT NOT NULL,
  client TEXT NOT NULL,
  software TEXT NOT NULL,
  resource TEXT NOT NULL,
  method TEXT NOT NULL,
  status INTEGER NOT NULL,
  hits INTEGER NOT NULL DEFAULT 1 CHECK(hits > 0),
  PRIMARY KEY(day,cohort,source,client,software,resource,method,status)
) WITHOUT ROWID;

CREATE TABLE notifications (
  day TEXT NOT NULL,
  reason TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 1,
  retry_after INTEGER NOT NULL,
  delivered INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(day,reason)
) WITHOUT ROWID;
