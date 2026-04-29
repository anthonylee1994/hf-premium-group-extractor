import {Inject, Injectable} from "@nestjs/common";
import type {Message} from "whatsapp-web.js";

import {WhatsAppContactsService} from "./contacts.service.js";

interface ImageAttachment {
    readonly mimeType: string;
    readonly url: string;
}

interface QuotedMessage {
    readonly sentAt: string;
    readonly senderName: string;
    readonly body: string;
}

interface MessageDetails {
    readonly sentAt: string;
    readonly senderName: string;
    readonly body: string;
    readonly image?: ImageAttachment;
    readonly quotedMessage?: QuotedMessage;
}

@Injectable()
export class WhatsAppMessagesService {
    public constructor(@Inject(WhatsAppContactsService) private readonly contactsService: WhatsAppContactsService) {}

    public formatMessage(message: Message, senderName: string): string {
        const sentAt = new Date(message.timestamp * 1000).toISOString();
        const body = this.getMessageBody(message);

        return `${sentAt} ${senderName}: ${body}`;
    }

    public getMessageBody(message: Message): string {
        return message.body.length > 0 ? message.body : `[${message.type}]`;
    }

    public async formatMessageWithDetails(message: Message, senderName: string): Promise<string> {
        const details = await this.getMessageDetails(message, senderName);

        return this.formatMessageDetails(details);
    }

    private async getImageAttachment(message: Message): Promise<ImageAttachment | undefined> {
        if (!message.hasMedia) {
            return undefined;
        }

        const media = await message.downloadMedia();

        if (!media.mimetype.startsWith("image/")) {
            return undefined;
        }

        return {
            mimeType: media.mimetype,
            url: `data:${media.mimetype};base64,${media.data}`,
        };
    }

    private async getQuotedMessage(message: Message): Promise<QuotedMessage | undefined> {
        if (!message.hasQuotedMsg) {
            return undefined;
        }

        const quotedMessage = await message.getQuotedMessage();
        const contact = await quotedMessage.getContact();

        return {
            sentAt: new Date(quotedMessage.timestamp * 1000).toISOString(),
            senderName: this.contactsService.getContactDisplayName(contact),
            body: this.getMessageBody(quotedMessage),
        };
    }

    private async getMessageDetails(message: Message, senderName: string): Promise<MessageDetails> {
        return {
            sentAt: new Date(message.timestamp * 1000).toISOString(),
            senderName,
            body: this.getMessageBody(message),
            image: await this.getImageAttachment(message),
            quotedMessage: await this.getQuotedMessage(message),
        };
    }

    private formatMessageDetails(details: MessageDetails): string {
        const lines = [`${details.sentAt} ${details.senderName}: ${details.body}`];

        if (details.image) {
            lines.push(`Image MIME: ${details.image.mimeType}`);
            lines.push(`Image URL: ${details.image.url}`);
        }

        if (details.quotedMessage) {
            lines.push(`Quoted message: ${details.quotedMessage.sentAt} ${details.quotedMessage.senderName}: ${details.quotedMessage.body}`);
        }

        return lines.join("\n");
    }
}
