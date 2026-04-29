import type {Message} from "whatsapp-web.js";

import {getContactDisplayName} from "./contacts.js";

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

export function formatMessage(message: Message, senderName: string): string {
    const sentAt = new Date(message.timestamp * 1000).toISOString();
    const body = message.body.length > 0 ? message.body : `[${message.type}]`;

    return `${sentAt} ${senderName}: ${body}`;
}

function getMessageBody(message: Message): string {
    return message.body.length > 0 ? message.body : `[${message.type}]`;
}

async function getImageAttachment(message: Message): Promise<ImageAttachment | undefined> {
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

async function getQuotedMessage(message: Message): Promise<QuotedMessage | undefined> {
    if (!message.hasQuotedMsg) {
        return undefined;
    }

    const quotedMessage = await message.getQuotedMessage();
    const contact = await quotedMessage.getContact();

    return {
        sentAt: new Date(quotedMessage.timestamp * 1000).toISOString(),
        senderName: getContactDisplayName(contact),
        body: getMessageBody(quotedMessage),
    };
}

async function getMessageDetails(message: Message, senderName: string): Promise<MessageDetails> {
    return {
        sentAt: new Date(message.timestamp * 1000).toISOString(),
        senderName,
        body: getMessageBody(message),
        image: await getImageAttachment(message),
        quotedMessage: await getQuotedMessage(message),
    };
}

function formatMessageDetails(details: MessageDetails): string {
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

export async function formatMessageWithDetails(message: Message, senderName: string): Promise<string> {
    const details = await getMessageDetails(message, senderName);

    return formatMessageDetails(details);
}
