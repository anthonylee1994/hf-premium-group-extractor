import {Inject, Injectable, Logger, OnModuleDestroy} from "@nestjs/common";
import {type Knex} from "knex";
import {KNEX_CONNECTION} from "./knex.js";

export interface StoredMessage {
    readonly id: string;
    readonly chatId: string;
    readonly chatName: string;
    readonly senderId: string;
    readonly senderName: string;
    readonly sentAt: string;
    readonly type: string;
    readonly body: string;
    readonly imageMimeType?: string;
    readonly imageUrl?: string;
    readonly imageSummary?: string;
    readonly quotedMessageId?: string;
    readonly quotedSenderName?: string;
    readonly quotedSentAt?: string;
    readonly quotedBody?: string;
    readonly rawMessageJson: string;
}

export type UpsertMessageResult = "inserted" | "updated";

export interface MessageImageSummaryTarget {
    readonly id: string;
    readonly imageUrl: string;
}

interface MessageRow {
    readonly id: string;
    readonly chat_id: string;
    readonly chat_name: string;
    readonly sender_id: string;
    readonly sender_name: string;
    readonly sent_at: string;
    readonly type: string;
    readonly body: string;
    readonly image_mime_type: string | null;
    readonly image_url: string | null;
    readonly image_summary: string | null;
    readonly quoted_message_id: string | null;
    readonly quoted_sender_name: string | null;
    readonly quoted_sent_at: string | null;
    readonly quoted_body: string | null;
    readonly raw_message_json: string;
    readonly created_at: string;
    readonly updated_at: string;
}

@Injectable()
export class MessagesRepository implements OnModuleDestroy {
    private readonly logger = new Logger(MessagesRepository.name);

    public constructor(@Inject(KNEX_CONNECTION) private readonly db: Knex) {}

    public async upsertMessage(message: StoredMessage): Promise<UpsertMessageResult> {
        const now = new Date().toISOString();
        const row = this.toRow(message, now);
        const existingMessage = await this.db<MessageRow>("messages").select("id").where({id: row.id}).first();

        await this.db<MessageRow>("messages").insert(row).onConflict("id").merge({
            chat_id: row.chat_id,
            chat_name: row.chat_name,
            sender_id: row.sender_id,
            sender_name: row.sender_name,
            sent_at: row.sent_at,
            type: row.type,
            body: row.body,
            image_mime_type: row.image_mime_type,
            image_url: row.image_url,
            quoted_message_id: row.quoted_message_id,
            quoted_sender_name: row.quoted_sender_name,
            quoted_sent_at: row.quoted_sent_at,
            quoted_body: row.quoted_body,
            raw_message_json: row.raw_message_json,
            updated_at: row.updated_at,
        });

        if (existingMessage) {
            this.logger.log(`Updated message ${message.id} from ${message.senderName} at ${message.sentAt}.`);
            return "updated";
        }

        this.logger.log(`Inserted message ${message.id} from ${message.senderName} at ${message.sentAt}.`);
        return "inserted";
    }

    public async findMessagesMissingImageSummary(messageIds: readonly string[]): Promise<MessageImageSummaryTarget[]> {
        if (messageIds.length === 0) {
            return [];
        }

        const rows = await this.db<MessageRow>("messages")
            .select("id", "image_url")
            .whereIn("id", messageIds)
            .whereNotNull("image_url")
            .where(function findMissingImageSummary() {
                this.whereNull("image_summary").orWhere("image_summary", "");
            });

        return rows
            .filter(function hasImageUrl(row): row is MessageRow & {readonly image_url: string} {
                return typeof row.image_url === "string" && row.image_url.length > 0;
            })
            .map(function toImageSummaryTarget(row) {
                return {
                    id: row.id,
                    imageUrl: row.image_url,
                };
            });
    }

    public async updateImageSummary(messageId: string, imageSummary: string): Promise<void> {
        const now = new Date().toISOString();

        await this.db<MessageRow>("messages").where({id: messageId}).update({
            image_summary: imageSummary,
            updated_at: now,
        });

        this.logger.log(`Updated image summary for message ${messageId}.`);
    }

    public async onModuleDestroy(): Promise<void> {
        await this.db.destroy();
    }

    private toRow(message: StoredMessage, now: string): MessageRow {
        return {
            id: message.id,
            chat_id: message.chatId,
            chat_name: message.chatName,
            sender_id: message.senderId,
            sender_name: message.senderName,
            sent_at: message.sentAt,
            type: message.type,
            body: message.body,
            image_mime_type: message.imageMimeType ?? null,
            image_url: message.imageUrl ?? null,
            image_summary: message.imageSummary ?? null,
            quoted_message_id: message.quotedMessageId ?? null,
            quoted_sender_name: message.quotedSenderName ?? null,
            quoted_sent_at: message.quotedSentAt ?? null,
            quoted_body: message.quotedBody ?? null,
            raw_message_json: message.rawMessageJson,
            created_at: now,
            updated_at: now,
        };
    }
}
