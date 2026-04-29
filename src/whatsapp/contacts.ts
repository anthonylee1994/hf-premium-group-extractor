import type {Contact, Message} from "whatsapp-web.js";

function normalize(value: string | undefined): string {
    return value?.trim().toLocaleLowerCase() ?? "";
}

function getContactNames(contact: Contact): string[] {
    return [contact.name, contact.pushname, contact.shortName, contact.number]
        .filter(function isString(value): value is string {
            return typeof value === "string" && value.trim().length > 0;
        })
        .map(function normalizeName(value) {
            return normalize(value);
        });
}

export function getContactDisplayName(contact: Contact): string {
    return contact.name ?? contact.pushname ?? contact.shortName ?? contact.number ?? "Unknown";
}

export async function isTargetSender(message: Message, targetSenderName: string): Promise<boolean> {
    const contact = await message.getContact();
    const names = getContactNames(contact);

    return names.includes(normalize(targetSenderName));
}
