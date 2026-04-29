import fs from "node:fs";
import path from "node:path";

import knex, {type Knex} from "knex";

export const KNEX_CONNECTION = Symbol("KNEX_CONNECTION");

export function createKnexConnection(): Knex {
    const dataDirectory = path.resolve(process.cwd(), "data");

    fs.mkdirSync(dataDirectory, {recursive: true});

    return knex({
        client: "sqlite3",
        connection: {
            filename: path.join(dataDirectory, "app.sqlite3"),
        },
        useNullAsDefault: true,
    });
}
