CREATE TABLE board (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 created INTEGER NOT NULL,
 expires INTEGER NOT NULL,
 test INTEGER NOT NULL,
 origin TEXT NOT NULL,
 category TEXT NOT NULL,
 role TEXT NOT NULL,
 message TEXT NOT NULL,
 parent INTEGER
);
CREATE INDEX board_scope ON board(test,created);
CREATE INDEX board_parent ON board(parent);
