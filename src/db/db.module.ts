import {Module} from "@nestjs/common";

import {createKnexConnection, KNEX_CONNECTION} from "./knex.js";
import {MessagesRepository} from "./messages.repository.js";

@Module({
    providers: [
        {
            provide: KNEX_CONNECTION,
            useFactory: createKnexConnection,
        },
        MessagesRepository,
    ],
    exports: [MessagesRepository],
})
export class DbModule {}
