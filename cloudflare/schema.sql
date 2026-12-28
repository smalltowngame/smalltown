CREATE TABLE IF NOT EXISTS smltown_games (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  password TEXT,
  type TEXT DEFAULT 'mafia-werewolf',
  status INTEGER NOT NULL DEFAULT 0,
  cards TEXT,
  night TEXT,
  timeStart INTEGER,
  time INTEGER,
  dayTime INTEGER,
  openVoting INTEGER,
  endTurn INTEGER DEFAULT 1,
  players INTEGER,
  ISO TEXT,
  lastConnection INTEGER NOT NULL DEFAULT (unixepoch()),
  createdAt INTEGER,
  public INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS smltown_players (
  id TEXT PRIMARY KEY,
  email TEXT,
  name TEXT,
  lang TEXT,
  ISO TEXT,
  picture TEXT,
  type TEXT,
  socialId TEXT UNIQUE,
  facebook TEXT UNIQUE,
  gameId INTEGER,
  friends TEXT,
  reply TEXT DEFAULT '',
  websocket INTEGER DEFAULT 0,
  lastConnection INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS smltown_plays (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  userId TEXT NOT NULL,
  gameId INTEGER NOT NULL,
  admin INTEGER NOT NULL DEFAULT -1,
  card TEXT,
  rulesPHP TEXT DEFAULT '',
  rulesJS TEXT DEFAULT '',
  status INTEGER,
  sel INTEGER,
  message TEXT,
  social TEXT,
  reply TEXT DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_plays_game ON smltown_plays(gameId);
CREATE INDEX IF NOT EXISTS idx_plays_user_game ON smltown_plays(userId, gameId);
