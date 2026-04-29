exports.up = async function up(knex) {
    await knex.schema.createTable("messages", function createMessagesTable(table) {
        table.text("id").primary();
        table.text("chat_id").notNullable();
        table.text("chat_name").notNullable();
        table.text("sender_id").notNullable();
        table.text("sender_name").notNullable();
        table.text("sent_at").notNullable();
        table.text("type").notNullable();
        table.text("body").notNullable();
        table.text("image_mime_type");
        table.text("image_url");
        table.text("quoted_message_id");
        table.text("quoted_sender_name");
        table.text("quoted_sent_at");
        table.text("quoted_body");
        table.text("raw_message_json").notNullable();
        table.text("created_at").notNullable();
        table.text("updated_at").notNullable();

        table.index(["chat_id", "sent_at"]);
        table.index(["sender_name"]);
    });
};

exports.down = async function down(knex) {
    await knex.schema.dropTable("messages");
};
