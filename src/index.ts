import qrcode from "qrcode-terminal";
import {appConfig} from "./config.js";
import {createWhatsAppClient} from "./whatsapp/client.js";
import {findTargetGroup, printTargetMessages} from "./whatsapp/groups.js";

const client = createWhatsAppClient();

client.on("qr", function handleQr(qr) {
    qrcode.generate(qr, {small: true});
});

client.on("ready", async function handleReady() {
    console.log("WhatsApp client ready.");

    const chat = await findTargetGroup(client, appConfig.targetGroupName);

    if (!chat) {
        console.error(`Group not found: ${appConfig.targetGroupName}`);
        return;
    }

    await printTargetMessages(chat, appConfig);
});

// TODO: Phase 2
// client.on("message", async function handleMessage(message: Message) {
//     const chat = await message.getChat();

//     if (!chat.isGroup || chat.name !== appConfig.targetGroupName || !(await isTargetSender(message, appConfig.targetSenderName))) {
//         return;
//     }

//     console.log(formatMessage(message, appConfig.targetSenderName));
// });

client.initialize();
