import {Module} from "@nestjs/common";

import {DbModule} from "../db/db.module.js";
import {ImagesModule} from "../images/images.module.js";
import {WhatsAppClientService} from "./client.service.js";
import {WhatsAppContactsService} from "./contacts.service.js";
import {WhatsAppGroupsService} from "./groups.service.js";
import {WhatsAppIngestionService} from "./whatsapp-ingestion.service.js";
import {WhatsAppMessagesService} from "./messages.service.js";

@Module({
    imports: [DbModule, ImagesModule],
    providers: [WhatsAppClientService, WhatsAppContactsService, WhatsAppGroupsService, WhatsAppMessagesService, WhatsAppIngestionService],
})
export class WhatsAppModule {}
