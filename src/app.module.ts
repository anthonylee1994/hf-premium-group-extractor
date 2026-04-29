import {Module} from "@nestjs/common";

import {WhatsAppModule} from "./whatsapp/whatsapp.module.js";

@Module({
    imports: [WhatsAppModule],
})
export class AppModule {}
