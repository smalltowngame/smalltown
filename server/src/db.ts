import mysql, { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { config } from './config';

let poolInstance: Pool | null = null;

export function getPool(): Pool {
  if (!poolInstance) {
    poolInstance = mysql.createPool({
      host: config.mysql.host,
      port: config.mysql.port,
      database: config.mysql.database,
      user: config.mysql.user,
      password: config.mysql.password,
      waitForConnections: true,
      connectionLimit: 10,
      namedPlaceholders: false,
      charset: 'utf8mb4',
      // Keep BIGINT / DECIMAL / timestamps consistent with legacy PHP PDO string/number behavior
      supportBigNumbers: true,
    });
  }
  return poolInstance;
}

export async function query<T extends RowDataPacket = RowDataPacket>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  const [rows] = await getPool().execute<T[]>(sql, params as any[]);
  return rows;
}

export async function exec(sql: string, params: unknown[] = []): Promise<ResultSetHeader> {
  const [result] = await getPool().execute<ResultSetHeader>(sql, params as any[]);
  return result;
}

export async function withTransaction<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const res = await fn(conn);
    await conn.commit();
    return res;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function waitForDatabase(maxAttempts = 30, delayMs = 1000): Promise<void> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await getPool().query('SELECT 1');
      return;
    } catch (err) {
      if (attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

export async function ensureTables(): Promise<void> {
  const publicDefault = Number.isFinite(config.publicGames) ? config.publicGames : 1;

  await getPool().query(`
    CREATE TABLE IF NOT EXISTS smltown_games (
      id int(11) UNSIGNED NOT NULL AUTO_INCREMENT,
      name varchar(255) UNIQUE NOT NULL,
      password varchar(255),
      type varchar(255) DEFAULT 'mafia-werewolf',
      status int(11) NOT NULL DEFAULT 0,
      cards text,
      night varchar(255),
      timeStart bigint(20),
      time bigint(20),
      dayTime int(11),
      openVoting int(1),
      endTurn int(1) DEFAULT 1,
      players int(11),
      ISO varchar(255),
      lastConnection timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      createdAt timestamp NULL DEFAULT CURRENT_TIMESTAMP,
      public int(1) DEFAULT ${publicDefault},
      PRIMARY KEY (id)
    )
  `);

  // Safe migration for existing MySQL installations without createdAt
  try {
    await getPool().query('ALTER TABLE smltown_games ADD COLUMN createdAt timestamp NULL DEFAULT NULL');
  } catch (err: any) {
    if (err?.code !== 'ER_DUP_FIELDNAME') {
      throw err;
    }
  }

  await getPool().query(`
    CREATE TABLE IF NOT EXISTS smltown_players (
      id varchar(255) UNIQUE NOT NULL,
      email varchar(255),
      name varchar(255),
      lang varchar(255),
      ISO varchar(255),
      picture varchar(255),
      type varchar(255),
      socialId varchar(255) UNIQUE,
      facebook varchar(255) UNIQUE,
      gameId int(11),
      friends text,
      reply text,
      websocket int(11) DEFAULT 0,
      lastConnection timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id)
    )
  `);

  await getPool().query(`
    CREATE TABLE IF NOT EXISTS smltown_plays (
      id int(11) UNSIGNED NOT NULL AUTO_INCREMENT,
      userId varchar(255) NOT NULL,
      gameId int(11) UNSIGNED NOT NULL,
      admin int(11) NOT NULL DEFAULT -1,
      card varchar(255),
      rulesPHP text,
      rulesJS text,
      status int(11),
      sel int(11),
      message text,
      social varchar(255),
      reply text,
      PRIMARY KEY (id)
    )
  `);
}

export async function closePool(): Promise<void> {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
  }
}
