exports.up = async function up(knex) {
    await knex.schema.alterTable("messages", function alterMessagesTable(table) {
        table.text("image_summary");
    });
};

exports.down = async function down(knex) {
    await knex.schema.alterTable("messages", function alterMessagesTable(table) {
        table.dropColumn("image_summary");
    });
};
