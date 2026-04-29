import qrcode from "qrcode-terminal";
import {Inject, Injectable, Logger, OnModuleInit} from "@nestjs/common";
import type {Chat, Contact, Message, MessageMedia} from "whatsapp-web.js";
import {appConfig} from "../config.js";
import {MessagesRepository, type StoredMessage} from "../db/messages.repository.js";
import {ImageSummaryService} from "../images/image-summary.service.js";
import {ImageUploadService} from "../images/image-upload.service.js";
import {WhatsAppClientService} from "./client.service.js";
import {WhatsAppContactsService} from "./contacts.service.js";
import {WhatsAppGroupsService} from "./groups.service.js";
import {WhatsAppMessagesService} from "./messages.service.js";

interface MessageId {
    readonly _serialized?: string;
}

@Injectable()
export class WhatsAppIngestionService implements OnModuleInit {
    private readonly logger = new Logger(WhatsAppIngestionService.name);

    public constructor(
        @Inject(WhatsAppClientService)
        private readonly clientService: WhatsAppClientService,
        @Inject(WhatsAppContactsService)
        private readonly contactsService: WhatsAppContactsService,
        @Inject(WhatsAppGroupsService)
        private readonly groupsService: WhatsAppGroupsService,
        @Inject(WhatsAppMessagesService)
        private readonly messagesService: WhatsAppMessagesService,
        @Inject(MessagesRepository)
        private readonly messagesRepository: MessagesRepository,
        @Inject(ImageSummaryService)
        private readonly imageSummaryService: ImageSummaryService,
        @Inject(ImageUploadService)
        private readonly imageUploadService: ImageUploadService
    ) {}

    public onModuleInit(): void {
        const client = this.clientService.getClient();

        client.on("qr", function handleQr(qr) {
            qrcode.generate(qr, {small: true});
        });

        client.on("ready", this.handleReady.bind(this));

        this.clientService.initialize();
    }

    private async handleReady(): Promise<void> {
        try {
            await this.ingestReadyClient();
        } catch (error) {
            this.logger.error(`WhatsApp ingestion failed: ${error instanceof Error ? error.stack : String(error)}`);
        }
    }

    private async ingestReadyClient(): Promise<void> {
        this.logger.log("WhatsApp client ready.");

        const chat = await this.groupsService.findTargetGroup(this.clientService.getClient(), appConfig.targetGroupName);

        if (!chat) {
            this.logger.error(`Group not found: ${appConfig.targetGroupName}`);
            return;
        }

        await this.ingestTargetMessages(chat);
    }

    private async ingestTargetMessages(chat: Chat): Promise<void> {
        const messages = await chat.fetchMessages({limit: appConfig.messageLimit});
        let matchedCount = 0;
        let insertedCount = 0;
        let updatedCount = 0;
        const matchedMessageIds: string[] = [];
        const matchedMessages = new Map<string, Message>();

        for (const message of messages) {
            const typedMessage = message as Message;

            if (!(await this.contactsService.isTargetSender(typedMessage, appConfig.targetSenderName))) {
                continue;
            }

            matchedCount += 1;
            const storedMessage = await this.buildStoredMessage(typedMessage, chat);
            const upsertResult = await this.messagesRepository.upsertMessage(storedMessage);

            matchedMessageIds.push(storedMessage.id);
            matchedMessages.set(storedMessage.id, typedMessage);

            if (upsertResult === "inserted") {
                insertedCount += 1;
            } else {
                updatedCount += 1;
            }
        }

        const summarizedCount = await this.summarizeMessageImages(matchedMessageIds, matchedMessages);

        this.logger.log(
            `Fetched ${messages.length} messages from "${appConfig.targetGroupName}", matched ${matchedCount} from "${appConfig.targetSenderName}", inserted ${insertedCount}, updated ${updatedCount}, summarized ${summarizedCount}.`
        );
    }

    private async summarizeMessageImages(messageIds: readonly string[], messagesById: ReadonlyMap<string, Message>): Promise<number> {
        const targets = await this.messagesRepository.findMessagesMissingImageSummary(messageIds);
        let summarizedCount = 0;

        this.logger.log(`Found ${targets.length} image messages missing summary.`);

        for (const target of targets) {
            const message = messagesById.get(target.id);

            if (!message) {
                this.logger.warn(`Image summary skipped for message ${target.id}: message object not found.`);
                continue;
            }

            const media = await message.downloadMedia();

            if (!this.isImageMedia(media)) {
                this.logger.warn(`Image summary skipped for message ${target.id}: image media unavailable.`);
                continue;
            }

            this.logger.log(`Summarizing image for message ${target.id}: ${target.imageUrl}`);

            const summary = await this.imageSummaryService.summarizeImage(media.data, media.mimetype);

            if (!summary) {
                this.logger.warn(`Image summary not generated for message ${target.id}.`);
                continue;
            }

            await this.messagesRepository.updateImageSummary(target.id, summary);
            summarizedCount += 1;
        }

        this.logger.log(`Updated image summaries for ${summarizedCount} messages.`);

        return summarizedCount;
    }

    private async buildStoredMessage(message: Message, chat: Chat): Promise<StoredMessage> {
        const contact = await message.getContact();
        const image = await this.getImageAttachment(message);
        const quotedMessage = await this.getQuotedMessage(message);

        return {
            id: this.getMessageId(message),
            chatId: this.getChatId(chat),
            chatName: chat.name,
            senderId: this.getSenderId(contact, message),
            senderName: this.contactsService.getContactDisplayName(contact),
            sentAt: new Date(message.timestamp * 1000).toISOString(),
            type: message.type,
            body: this.messagesService.getMessageBody(message),
            imageMimeType: image?.mimeType,
            imageUrl: image?.url,
            quotedMessageId: quotedMessage?.id,
            quotedSenderName: quotedMessage?.senderName,
            quotedSentAt: quotedMessage?.sentAt,
            quotedBody: quotedMessage?.body,
            rawMessageJson: this.getRawMessageJson(message),
        };
    }

    private async getImageAttachment(message: Message): Promise<{readonly mimeType: string; readonly url?: string} | undefined> {
        if (!message.hasMedia) {
            return undefined;
        }

        const media = await message.downloadMedia();

        if (!this.isImageMedia(media)) {
            return undefined;
        }

        const imageUrl = await this.imageUploadService.uploadImage(media.data, media.mimetype);

        return {
            mimeType: media.mimetype,
            url: imageUrl,
        };
    }

    private async getQuotedMessage(message: Message): Promise<{readonly id: string; readonly senderName: string; readonly sentAt: string; readonly body: string} | undefined> {
        if (!message.hasQuotedMsg) {
            return undefined;
        }

        const quotedMessage = await message.getQuotedMessage();
        const contact = await quotedMessage.getContact();

        return {
            id: this.getMessageId(quotedMessage),
            senderName: this.contactsService.getContactDisplayName(contact),
            sentAt: new Date(quotedMessage.timestamp * 1000).toISOString(),
            body: this.messagesService.getMessageBody(quotedMessage),
        };
    }

    private isImageMedia(media: MessageMedia | undefined): media is MessageMedia {
        return typeof media?.mimetype === "string" && media.mimetype.startsWith("image/");
    }

    private getMessageId(message: Message): string {
        const messageId = (message.id as MessageId)._serialized;

        if (!messageId) {
            throw new Error("WhatsApp message has no serialized id.");
        }

        return messageId;
    }

    private getChatId(chat: Chat): string {
        const chatId = (chat.id as MessageId)._serialized;

        if (!chatId) {
            throw new Error("WhatsApp chat has no serialized id.");
        }

        return chatId;
    }

    private getSenderId(contact: Contact, message: Message): string {
        return contact.id?._serialized ?? message.author ?? message.from;
    }

    private getRawMessageJson(message: Message): string {
        try {
            return JSON.stringify(message);
        } catch {
            return JSON.stringify({
                id: this.getMessageId(message),
                from: message.from,
                author: message.author,
                timestamp: message.timestamp,
                type: message.type,
                body: message.body,
                hasMedia: message.hasMedia,
                hasQuotedMsg: message.hasQuotedMsg,
            });
        }
    }
}
