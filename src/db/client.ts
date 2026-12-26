import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

let dbPromise: Promise<SQLiteDatabase> | null = null;

/** Single shared connection to the on-device database. */
export function getDb(): Promise<SQLiteDatabase> {
  dbPromise ??= openDatabaseAsync('leftoverchef.db').then(async (db) => {
    await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    return db;
  });
  return dbPromise;
}
