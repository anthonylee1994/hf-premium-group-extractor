import {Inject, Injectable} from "@nestjs/common";
import type {Chat, Client, Message} from "whatsapp-web.js";

import {WhatsAppContactsService} from "./contacts.service.js";
import {WhatsAppMessagesService} from "./messages.service.js";

const getChatsRetryCount = 3;
const getChatsRetryDelayMs = 5_000;

interface PrintTargetMessagesOptions {
    readonly messageLimit: number;
    readonly targetGroupName: string;
    readonly targetSenderName: string;
}

@Injectable()
export class WhatsAppGroupsService {
    public constructor(
        @Inject(WhatsAppContactsService)
        private readonly contactsService: WhatsAppContactsService,
        @Inject(WhatsAppMessagesService)
        private readonly messagesService: WhatsAppMessagesService
    ) {}

    public async findTargetGroup(client: Client, targetGroupName: string): Promise<Chat | undefined> {
        const chats = await client.getChats();

        return chats.find(function isTargetGroup(chat) {
            return chat.isGroup && chat.name === targetGroupName;
        });
    }

    public async printTargetMessages(chat: Chat, options: PrintTargetMessagesOptions): Promise<void> {
        const messages = await chat.fetchMessages({limit: options.messageLimit});
        let matchedCount = 0;

        for (const message of messages) {
            if (await this.contactsService.isTargetSender(message as Message, options.targetSenderName)) {
                matchedCount += 1;
                console.log(await this.messagesService.formatMessageWithDetails(message as Message, options.targetSenderName));
            }
        }

        console.log(`Fetched ${messages.length} messages from "${options.targetGroupName}", matched ${matchedCount} from "${options.targetSenderName}".`);
    }

    private async delay(delayMs: number): Promise<void> {
        await new Promise<void>(function resolveAfterDelay(resolve) {
            setTimeout(resolve, delayMs);
        });
    }
}
