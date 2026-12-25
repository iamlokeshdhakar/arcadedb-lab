import { limits } from "./limits.ts";

/** What the learner's statements may do: everything with types and records, nothing with the server. */
export const groups = {
  version: 2,
  databases: {
    "*": {
      groups: {
        admin: group(["updateSecurity", "updateSchema", "updateDatabaseSettings"]),
        learner: group(["updateSchema"]),
        "*": { access: [], resultSetLimit: -1, readTimeout: -1, types: { "*": { access: [] } } },
      },
    },
  },
};

function group(access: string[]) {
  const records = ["createRecord", "readRecord", "updateRecord", "deleteRecord"];
  return { access, resultSetLimit: -1, readTimeout: -1, types: { "*": { access: records } } };
}

/** Settings that protect the session. The runner reads them back after the start and stops if one is not in force. */
export const protection: Record<string, string> = {
  "arcadedb.server.httpIncomingHost": "127.0.0.1",
  "arcadedb.command.timeout": String(limits.statementMs),
  "arcadedb.server.httpQueryMaxResultRows": String(limits.serverRows),
  "arcadedb.server.httpBodyContentMaxSize": "1000000",
  "arcadedb.polyglotEngineEnabled": "false",
  "arcadedb.opencypher.loadCsv.allowRemoteUrls": "false",
  "arcadedb.opencypher.loadCsv.allowFileUrls": "false",
  "arcadedb.support.autoRegister": "false",
};

/** ArcadeDB lists only the settings of a database. The scripting engine is checked by the list of languages. */
export const unlisted = new Set([
  "arcadedb.server.httpIncomingHost",
  "arcadedb.server.httpQueryMaxResultRows",
  "arcadedb.server.httpBodyContentMaxSize",
  "arcadedb.polyglotEngineEnabled",
  "arcadedb.support.autoRegister",
]);

/** Settings that suit a lab, where a learner stops to read. */
const slow = {
  "arcadedb.server.httpSessionExpireTimeout": String(limits.transactionSeconds),
  // ArcadeDB removes a log file after a minute without use. The Storage Explorer shows it, so here it stays.
  "arcadedb.txWalIdleTimeout": String(limits.maximumAgeMs),
};

const folders = {
  "arcadedb.server.rootPath": "/lab",
  "arcadedb.server.databaseDirectory": "/lab/databases",
  "arcadedb.server.rootPasswordPath": "/lab/run/root",
  "arcadedb.server.httpIncomingPort": "2480",
};

export const settings = Object.entries({ ...folders, ...protection, ...slow }).map(
  ([name, value]) => `-D${name}=${value}`,
);
