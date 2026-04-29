import type {Chat, Client, Message} from "whatsapp-web.js";
import {isTargetSender} from "./contacts.js";
import {formatMessageWithDetails} from "./messages.js";

interface PrintTargetMessagesOptions {
    readonly messageLimit: number;
    readonly targetGroupName: string;
    readonly targetSenderName: string;
}

export async function findTargetGroup(client: Client, targetGroupName: string): Promise<Chat | undefined> {
    const chats = await client.getChats();

    return chats.find(function isTargetGroup(chat) {
        return chat.isGroup && chat.name === targetGroupName;
    });
}

export async function printTargetMessages(chat: Chat, options: PrintTargetMessagesOptions): Promise<void> {
    const messages = await chat.fetchMessages({limit: options.messageLimit});
    let matchedCount = 0;

    for (const message of messages) {
        if (await isTargetSender(message as Message, options.targetSenderName)) {
            matchedCount += 1;
            console.log(await formatMessageWithDetails(message as Message, options.targetSenderName));
        }
    }

    console.log(`Fetched ${messages.length} messages from "${options.targetGroupName}", matched ${matchedCount} from "${options.targetSenderName}".`);
}
