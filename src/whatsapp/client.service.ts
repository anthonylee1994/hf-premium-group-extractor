import {Injectable, OnModuleDestroy} from "@nestjs/common";
import whatsappWebJs from "whatsapp-web.js";

const {Client, LocalAuth} = whatsappWebJs;

@Injectable()
export class WhatsAppClientService implements OnModuleDestroy {
    private readonly client = new Client({
        authStrategy: new LocalAuth(),
        authTimeoutMs: 120_000,
        puppeteer: {
            protocolTimeout: 180_000,
        },
    });

    public getClient(): whatsappWebJs.Client {
        return this.client;
    }

    public initialize(): void {
        this.client.initialize();
    }

    public async onModuleDestroy(): Promise<void> {
        await this.client.destroy();
    }
}
