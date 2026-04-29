const fs = require("node:fs");
const path = require("node:path");

const dataDirectory = path.resolve(__dirname, "data");

fs.mkdirSync(dataDirectory, {recursive: true});

module.exports = {
    client: "sqlite3",
    connection: {
        filename: path.join(dataDirectory, "app.sqlite3"),
    },
    migrations: {
        directory: path.resolve(__dirname, "src/db/migrations"),
        tableName: "knex_migrations",
    },
    useNullAsDefault: true,
};
