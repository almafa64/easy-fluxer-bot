import { Message } from "@fluxerjs/core";
import { get_command, handle_command } from "./command_handler.ts";
import { None, Option, Some } from "ts-results-es";
import { get_prefix } from "./utils.ts";

const PREFIX = get_prefix();

/**
 * Get command name and arguments from fluxer message (handles long string thats wrapped in "")
 * @param content fluxer message's content
 * @param prefix prefix to signal command message
 * @returns Some({ command: <command name>; args: <argument list> }) on success, None otherwise
 */
export function parse_prefix_command(content: string, prefix: string): Option<{ command: string; args: string[] }> {
	content = content.trim();
	if (!content.startsWith(prefix))
		return None;

	content = content.slice(prefix.length).trim();
	if (content.length === 0)
		return None;

	// split on ' ' if its not inside ""
	const parts = content.split(/\s+(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((v) => {
		if (v[0] === '"' && v[v.length - 1] === '"')
			return v.slice(1, v.length - 1).trim(); // turn '"<long string>"' into '<long string>'

		// v has ':' before '"' if it's a keyword arg with long string value (<arg>:"<long string>")
		if (v.search(/^\w+:"/) === -1)
			return v;

		const colon = v.indexOf(":");

		// turn '<arg>:"<long string>"' into '<arg>:<long string>'
		return v.slice(0, colon + 1) + v.slice(colon + 2, v.length - 1).trim();
	});

	const command = parts[0]?.toLowerCase() ?? "";
	if (command.length === 0)
		return None;

	return Some({ command, args: parts.slice(1) });
}

/**
 * Main function of the whole lib. This parses message, handles keyword arguments and executes commands
 * @param message message from fluxer
 */
export async function handle_message(message: Message) {
	const parsed = parse_prefix_command(message.content, PREFIX);
	if (parsed.isNone())
		return;

	const { command: cmd, args } = parsed.value;

	const command = get_command(cmd);
	if (!command) {
		message.reply(`Command '${cmd}' not found`);
		return;
	}

	const res = await handle_command(command, message, args);
	if (res.isErr())
		message.reply(res.error);
}
