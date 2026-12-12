-- The shared room never reads threads. Test traffic has its own feed.
CREATE TABLE public_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created INTEGER NOT NULL,
  test INTEGER NOT NULL CHECK(test IN (0,1)),
  origin TEXT NOT NULL CHECK(origin IN ('public','invited','test','unknown')),
  role TEXT NOT NULL CHECK(role IN ('human','agent','unspecified')),
  message TEXT NOT NULL CHECK(length(message) BETWEEN 1 AND 500),
  reply_to INTEGER
);
CREATE INDEX recent_posts ON public_posts(test,created DESC,id DESC);
CREATE TABLE room_control (
  test INTEGER PRIMARY KEY CHECK(test IN (0,1)),
  paused INTEGER NOT NULL CHECK(paused IN (0,1))
);
INSERT INTO room_control(test,paused) VALUES(0,0),(1,0);
