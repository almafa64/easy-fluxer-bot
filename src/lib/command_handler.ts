import * as fs from "fs/promises";
import * as path from "path";
import { Guild, Message } from "@fluxerjs/core";
import { SnowflakeUtil } from "@fluxerjs/util";
import { read_command_file, read_command_files } from "./command_file_parser.ts";
import { Command, CommandHelpGenerator, UserCommand } from "./command_types.ts";
import { UserArgumentSchema } from "./argument_types.ts";
import { Err, Ok, Result } from "ts-results-es";
import { command_sorter, get_prefix, permissions_to_name } from "./utils.ts";
import { create_args_object } from "./argument_handler.ts";
import { log, LogLevels, Sites } from "./logging.ts";

// re-export Argument so command files only have to import this module
export { UserArgument } from "./argument_types.ts";

const PREFIX = get_prefix();

let commands: Map<string, Command> | undefined = undefined;

let command_dir = path.resolve("./commands");
if (path.basename(path.dirname(command_dir)) === "src")
	command_dir = path.resolve("../commands");

export function create_command<T extends UserArgumentSchema>(command: UserCommand<T>) {
	return command;
}

/** Get one command from commands map by its cmd name */
export function get_command(name: string) {
	if (!commands)
		throw new Error("Command handler was not initialized");

	return commands.get(name);
}

/** Get cloned version of the commands map */
export function get_commands() {
	if (!commands)
		throw new Error("Command handler was not initialized");

	return new Map(commands);
}

/**
 * Checks allowed roles for message author
 * @param command The Command thats being run
 * @param message The fluxer message
 * @param guild Guild from where message was sent
 * @returns Ok(false) if roles werent defined, Ok(true) if author has role, Err(\<error\>) if author doesnt have role
 */
async function check_roles_for_author(
	command: Command,
	message: Message,
	guild: Guild,
): Promise<Result<boolean, string>> {
	if (!command.roles)
		return Ok(false);

	const member = await guild.members.resolve(message.author.id);
	for (const role of command.roles) {
		let role_id;

		if (SnowflakeUtil.isValid(role))
			role_id = role;
		else
			role_id = guild.roles.findKey((v) => v.name === role) ?? "";

		if (member.roles.has(role_id))
			return Ok(true);
	}

	return Err(`Missing any of the following roles: '${command.roles.join("', '")}'`);
}

/**
 * Checks allowed users for message author
 * @param command The Command thats being run
 * @param message The fluxer message
 * @param guild Guild from where message was sent
 * @returns Ok(false) if users werent defined, Ok(true) if author is in users list, Err(\<error\>) if author isn't in users list
 */
async function check_users_for_author(
	command: Command,
	message: Message,
	guild: Guild,
): Promise<Result<boolean, string>> {
	if (!command.users)
		return Ok(false);

	const author_id = message.author.id;
	for (const user of command.users) {
		let user_id;

		if (SnowflakeUtil.isValid(user))
			user_id = user;
		else
			user_id = guild.members.findKey((v) => v.displayName === user) ?? "";

		if (user_id === author_id)
			return Ok(true);
	}

	return Err(`Not in the allowed user list: '${command.users.join("', '")}'`);
}

/**
 * Checks allowed permissions for message author
 * @param command The Command thats being run
 * @param message The fluxer message
 * @param guild Guild from where message was sent
 * @returns Ok(false) if permissions werent defined, Ok(true) if author has permission, Err(\<error\>) if author doesnt have permission
 */
async function check_perms_for_author(
	command: Command,
	message: Message,
	guild: Guild,
): Promise<Result<boolean, string>> {
	// there must be at least permission to check
	// eslint-disable-next-line @typescript-eslint/strict-boolean-expressions
	if (!command.permissions)
		return Ok(false);

	const member = await guild.members.resolve(message.author.id);

	if (member.permissions.any(command.permissions))
		return Ok(true);

	return Err(`Missing any of the following permissions: '${permissions_to_name(command.permissions).join("', '")}'`);
}

/**
 * Main command handler function, checks users/roles/permissions, parses keyword arguments and converts args to their real types and executes the command
 * @param command The Command to run
 * @param message The fluxer message
 * @param args String argument values from parse_prefix_command
 * @returns
 */
export async function handle_command(
	command: Command,
	message: Message,
	args: string[],
): Promise<Result<void, string>> {
	const guild = await message.resolveGuild();
	if (!guild)
		return Err("Command was not used in a guild");

	const sub_command = command.sub_commands?.find((v) => v.cmd === args[0]);
	if (sub_command)
		return await handle_command(sub_command, message, args.slice(1));

	const role_res = await check_roles_for_author(command, message, guild);
	const user_res = await check_users_for_author(command, message, guild);
	const perm_res = await check_perms_for_author(command, message, guild);
	const check_results = [role_res, user_res, perm_res];

	// dont return error if at least one check succeded, and skip undefined checks
	if (!check_results.some((res) => res.unwrapOr(false))) {
		const errors = check_results.filter((res) => res.isErr()).map((res) => res.error);

		if (errors.length > 0)
			return Err(errors.join(" and "));
	}

	const args_object = await create_args_object(command, args, guild);

	if (args_object.isErr())
		return args_object.mapErr((e) => `${e}\n${generate_command_usage(command)}`);

	if (command.execute)
		await command.execute(message, args_object.value);

	return Ok.EMPTY;
}

/**
 * Clears `command` from commands and rereads `command` from its file
 *
 * This is the only reload function that cannot handle cmd change
 */
export async function reload_command(command: string | Command): Promise<Result<void, string>> {
	if (!commands)
		return Err("Command handler was not initialized");

	if (typeof command === "string") {
		const new_command = get_command(command);
		if (!new_command)
			return Err("Command not found");

		command = new_command;
	}

	command.pre_reload?.();

	const res = await read_command_file(command.file_path);
	if (res.isErr())
		return res;

	const cmd = command.get_command_path_string();
	const new_commands = res.value;

	const new_command = new_commands.get(cmd);
	if (!new_command)
		return Err(`Command '${cmd}' not found in reloaded command file ('${command.file_path}')`);

	commands.set(cmd, new_command);

	new_command.post_reload?.();

	return Ok.EMPTY;
}

/** Clears every command from `command`'s file and rereads that file */
export async function reload_command_file(command: string | Command): Promise<Result<void, string>> {
	if (!commands)
		return Err("Command handler was not initialized");

	if (typeof command === "string") {
		const new_command = get_command(command);
		if (!new_command)
			return Err(`Command '${command}' not found`);

		command = new_command;
	}

	command = command.get_root_command();
	command.walk_commands((command) => {
		command.pre_reload?.();
		commands?.delete(command.get_command_path_string());
	});

	const res = await read_command_file(command.file_path);
	if (res.isErr())
		return res;

	res.value.forEach((command) => {
		commands?.set(command.cmd, command);
		command.post_reload?.();
	});

	return Ok.EMPTY;
}

/** Clears commands map and reads every command file found in command_dir */
export async function reload_all_command(): Promise<Result<void, string>> {
	const is_reload = commands != undefined;

	if (is_reload)
		commands!.values().forEach((command) => command.pre_reload?.());

	const res = await read_command_files(command_dir);
	if (res.isErr())
		return res;

	commands = res.value;

	if (is_reload)
		commands.values().forEach((command) => command.post_reload?.());
	else
		commands.values().forEach((command) => command.setup?.());

	return Ok.EMPTY;
}

/** Create command_dir if it doesnt exists and read in all command files */
async function command_handler_init() {
	await fs.mkdir(command_dir, { recursive: true });

	const res = await reload_all_command();
	if (res.isErr())
		log(LogLevels.ERROR, Sites.CMD_HANDLER, res.error);
}

/**
 * Generate a help menu string from commands with {@link command_help_generator}
 * @param command_help_generator Callback function to generate help for one command
 * @param compact true to only show command name and help string, false to show everything
 */
export function generate_help_menu(command_help_generator: CommandHelpGenerator, compact = false) {
	if (!commands)
		throw new Error("Command handler was not initialized");

	let out = "";

	for (const command of commands.values().filter((v) => v.parent === undefined).toArray().sort(command_sorter)) {
		if (command.help !== false)
			out += command_help_generator(command, compact);
	}

	return out;
}

export function generate_command_usage(command: Command) {
	let out = "";
	const full_cmd = command.get_command_path().join(" ");

	if (!command.execute)
		return out;

	out += `__usage__: \`${PREFIX}${full_cmd}`;
	if (command.args && Object.entries(command.args).length > 0) {
		for (const [arg_name, arg] of Object.entries(command.args)) {
			const opt = arg.optional ?? false;
			out += opt ? ` [${arg_name}]` : ` <${arg_name}>`;
		}
	}

	out += "`";
	return out;
}

// only run init when not testing
if (process.env.NODE_TEST_CONTEXT === undefined)
	command_handler_init();
