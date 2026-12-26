import { Client, Events } from "@fluxerjs/core";
import { handle_message } from "./lib/message_handler.ts";
import { get_prefix, get_token, get_url } from "./lib/utils.ts";
import { log, LogLevels, Sites } from "./lib/logging.ts";

const PREFIX = get_prefix();
const TOKEN = get_token();
const URL = get_url();

const client = await Client.fromDiscovery(URL);

client.once(Events.Ready, async () => {
	log(LogLevels.INFO, Sites.BOT, `Logged in as ${client.user?.username}`);

	client.user?.setPresence({
		status: "online",
		customStatus: { text: `Try ${PREFIX}help` },
	});
});

client.on(Events.MessageCreate, async (msg) => {
	if (msg.author.bot)
		return;

	await handle_message(msg);
});

await client.login(TOKEN);
