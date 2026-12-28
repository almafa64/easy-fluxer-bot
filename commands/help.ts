import { create_command, generate_help_menu, get_command, UserArgument } from "#root/src/lib/command_handler.ts";
import { generate_command_help } from "#root/src/help_command_functions.js";
import { reply_with_split_at } from "#root/src/lib/utils.ts";

export default create_command({
	cmd: "help",
	help: "Display a compact help menu, use command selector for full menu page for one command",
	args: {
		"command": new UserArgument("string", "Select command to show help for", true),
	},
	execute: async (message, args) => {
		const cmd_name = args.command;

		if (!cmd_name)
			await reply_with_split_at(message, generate_help_menu(generate_command_help, true), "\n-");
		else {
			const command = get_command(cmd_name);
			if (!command) {
				await message.reply(`No command named '${cmd_name}' found`);
				return;
			}

			await reply_with_split_at(message, generate_command_help(command), "\n  -");
		}
	},
	sub_commands: [
		create_command({
			cmd: "all",
			help: "Display a full help menu for every command",
			execute: async (message, args) => {
				await reply_with_split_at(message, generate_help_menu(generate_command_help), "\n-");
			},
		}),
	],
});
