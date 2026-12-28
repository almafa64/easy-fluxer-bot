import {
	create_command,
	reload_all_command,
	reload_command,
	reload_command_file,
	UserArgument,
} from "#root/src/lib/command_handler.ts";
import { InheritFlag } from "#root/src/lib/command_types.ts";
import { PermissionFlags } from "@fluxerjs/core";

export default create_command({
	cmd: "reload",
	help: "Reload commands",
	args: {
		"command": new UserArgument("string", "Select command to reload or 'all' to reload all command"),
	},
	permissions: PermissionFlags.Administrator,
	execute: async (message, args) => {
		const cmd_name = args.command;

		message = await message.reply(`Reloading command '${cmd_name}'...`);

		const res = await reload_command(cmd_name);

		await message.edit({ content: res.isErr() ? res.error : `Reloaded command '${cmd_name}'!` });
	},
	sub_commands: [
		create_command({
			cmd: "file",
			help: "Reload the whole file which has <command> (must be used when command name changed)",
			args: {
				"command": "string",
			},
			inherit: InheritFlag.All,
			execute: async (message, args) => {
				const cmd_name = args.command;

				message = await message.reply("Reloading commands...");

				const res = await reload_command_file(cmd_name);

				await message.edit({ content: res.isErr() ? res.error : `Reloaded command '${cmd_name}'!` });
			},
		}),
		create_command({
			cmd: "all",
			help: "Update command database, reloads everything and adds/removes new/deleted commands",
			inherit: InheritFlag.All,
			execute: async (message, args) => {
				message = await message.reply("Reloading commands...");

				const res = await reload_all_command();

				await message.edit({ content: res.isErr() ? res.error : "Reloaded commands!" });
			},
		}),
	],
});
