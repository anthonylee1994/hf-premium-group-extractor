import whatsappWebJs from "whatsapp-web.js";

const {Client, LocalAuth} = whatsappWebJs;

export function createWhatsAppClient(): whatsappWebJs.Client {
    return new Client({
        authStrategy: new LocalAuth(),
    });
}
