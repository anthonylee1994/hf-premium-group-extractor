import {Injectable} from "@nestjs/common";
import type {Contact, Message} from "whatsapp-web.js";

@Injectable()
export class WhatsAppContactsService {
    public getContactDisplayName(contact: Contact): string {
        return contact.name ?? contact.pushname ?? contact.shortName ?? contact.number ?? "Unknown";
    }

    public async isTargetSender(message: Message, targetSenderName: string): Promise<boolean> {
        const contact = await message.getContact();
        const names = this.getContactNames(contact);

        return names.includes(WhatsAppContactsService.normalize(targetSenderName));
    }

    private getContactNames(contact: Contact): string[] {
        return [contact.name, contact.pushname, contact.shortName, contact.number]
            .filter(function isString(value): value is string {
                return typeof value === "string" && value.trim().length > 0;
            })
            .map(function normalizeName(value) {
                return WhatsAppContactsService.normalize(value);
            });
    }

    private static normalize(value: string | undefined): string {
        return value?.trim().toLocaleLowerCase() ?? "";
    }
}
