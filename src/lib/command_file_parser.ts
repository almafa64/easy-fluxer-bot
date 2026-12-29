import * as fs from "fs/promises";
import * as path from "path";
import { Command, InheritFlag, UserCommand } from "./command_types.ts";
import {
	AnyUserArgument,
	Argument,
	ArgumentSchema,
	ArgumentTypes,
	NumberArgumentOptions,
	StringArgumentOptions,
	UserArgument,
	UserArgumentSchema,
	UserArgumentTypes,
} from "./argument_types.ts";
import { Err, Ok, Result } from "ts-results-es";
import { PermissionsBitField } from "@fluxerjs/core";
import { arg_type_sorter } from "./argument_handler.ts";
import { log, LogLevels, Sites } from "./logging.ts";
//import "esm-reload"

function cmd_err(command: UserCommand, file_path: string) {
	return `command '${command.cmd}' ('${file_path}')`;
}

function arg_err(arg_name: string, command: UserCommand, file_path: string) {
	return `argument '${arg_name}' of command '${command.cmd}' ('${file_path}')`;
}

function check_string_arg_options(options: StringArgumentOptions): Result<void, string> {
	if (options.literals) {
		if (options.max_length !== undefined || options.min_length !== undefined)
			return Err("cannot set max_length nor min_length when argument has literals");
		for (const e of options.literals) {
			if (typeof e !== "string")
				return Err(`literal '${e}' must be string for string type argument`);
		}
	}

	if (options.min_length !== undefined) {
		if (typeof options.min_length !== "number")
			return Err(`min_length must be a number`);
		if (options.min_length < 0)
			return Err(`min_length cannot be negative`);
	}

	if (options.max_length !== undefined) {
		if (typeof options.max_length !== "number")
			return Err(`max_length must be a number`);
		if (options.max_length < 0)
			return Err(`max_length cannot be negative`);
		if (options.min_length !== undefined && options.min_length >= options.max_length)
			return Err(`min_length cannot be greater than or equal to max_length`);
	}

	return Ok.EMPTY;
}

function check_number_arg_options(options: NumberArgumentOptions): Result<void, string> {
	if (options.literals) {
		if (options.min !== undefined || options.max !== undefined)
			return Err("cannot set max nor min when argument has literals");
		for (const e of options.literals) {
			if (typeof e !== "number")
				return Err(`literal '${e}' must be number for number type argument`);
		}
	}

	if (options.min !== undefined) {
		if (typeof options.min !== "number")
			return Err(`min must be a number`);
	}

	if (options.max !== undefined) {
		if (typeof options.max !== "number")
			return Err(`max must be a number`);
		if (options.min !== undefined && options.min >= options.max)
			return Err(`min cannot be greater than or equal to max`);
	}

	return Ok.EMPTY;
}

function check_arg_options(arg: AnyUserArgument): Result<void, string> {
	const arg_options = arg.get_argument_options();

	for (const [_type, options] of Object.entries(arg_options)) {
		const type = _type as keyof typeof arg_options;

		if (type === "string") {
			const res = check_string_arg_options(options as StringArgumentOptions);
			if (res.isErr())
				return res;
		} else if (type === "number") {
			const res = check_number_arg_options(options as NumberArgumentOptions);
			if (res.isErr())
				return res;
		}
	}

	return Ok.EMPTY;
}

/**
 * Validates `command`
 *
 * This will sort arg types based on type levels with {@link arg_type_sorter}
 * @param command command to validate
 * @param file_path path in which `command` is in
 * @returns Err(\<error (or error[] if there were error(s) in subcommands)\>) on check error
 */
function check_user_command(command: UserCommand, file_path: string): Result<void, string | string[]> {
	if (command.cmd === "")
		return Err(`ommand at '${file_path}' has empty name`);

	if (command.cmd.search(/\s/) != -1)
		return Err(`${cmd_err(command, file_path)} has space(s) in its name`);

	if (command.cmd.search(/\W/) != -1)
		return Err(`${cmd_err(command, file_path)} has non ASCII character(s)`);

	if (!command.execute && (!command.sub_commands || command.sub_commands.length === 0))
		return Err(`${cmd_err(command, file_path)} doesn't have execute() method or sub commands`);

	if (command.args) {
		let was_optional = false;

		for (const [arg_name, arg_type] of Object.entries(command.args)) {
			if (arg_name.search(/\s/) != -1)
				return Err(`${arg_err(arg_name, command, file_path)} has space(s) in its name`);

			if (arg_name.search(/\W/) != -1)
				return Err(`${arg_err(arg_name, command, file_path)} has non ASCII character(s)`);

			let _type: UserArgumentTypes;
			let opt = false;

			if (arg_type instanceof UserArgument) {
				const res = check_arg_options(arg_type);
				if (res.isErr())
					return res.mapErr((e) => `${arg_err(arg_name, command, file_path)} options error: ${e}`);

				_type = arg_type.type;
				opt = arg_type.optional ?? false;
			} else {
				_type = arg_type;
			}

			if (was_optional && !opt)
				return Err(`${arg_err(arg_name, command, file_path)} is a required argument after an optional one`);

			was_optional = opt;

			if (Array.isArray(_type)) {
				_type = _type as ArgumentTypes;

				let new_type: UserArgumentTypes;

				if (_type.length === 0) {
					log(
						LogLevels.WARNING,
						Sites.CMD_PARSER,
						`${arg_err(arg_name, command, file_path)} has an empty type list -> converted to string`,
					);

					new_type = "string";
				} else {
					// deduplicate types and sort based on match criteria
					new_type = [...new Set(_type)].sort(arg_type_sorter);
				}

				if (arg_type instanceof UserArgument)
					arg_type.type = new_type;
				else
					command.args[arg_name] = new_type;
			}
		}
	}

	if (command.permissions !== undefined) {
		try {
			PermissionsBitField.resolve(command.permissions);
		} catch (e) {
			return Err((e as RangeError).message);
		}
	}

	if (command.inherit !== undefined) {
		if (command.inherit > InheritFlag.All)
			return Err(`command '${command.cmd}' has bad inheritence settings`);
	}

	const errs: string[] = [];

	if (command.sub_commands) {
		for (let i = command.sub_commands.length - 1; i >= 0; i--) {
			const sub = command.sub_commands[i];

			const sub_res = check_user_command(sub, file_path);
			if (sub_res.isOk())
				continue;

			const sub_err = sub_res.error;
			if (typeof sub_err === "string") {
				command.sub_commands.splice(i, 1);
				errs.unshift(`remvoing sub command of '${command.cmd}': ${sub_err}`);
				continue;
			}

			for (const e of sub_err)
				errs.unshift(`remvoing sub command of '${command.cmd}': ${e}`);
		}
	}

	if (errs.length != 0)
		return Err(errs);

	return Ok.EMPTY;
}

function check_inherit(command: UserCommand, flag: InheritFlag) {
	return (command.inherit !== undefined) && ((command.inherit & flag) !== 0);
}

function convert_args_to_argument(args?: UserArgumentSchema) {
	if (!args)
		return;

	const new_args: ArgumentSchema = {};

	for (const [name, type] of Object.entries(args)) {
		let arg: Argument;

		if (type instanceof UserArgument) {
			arg = new Argument(
				typeof type.type === "object" ? type.type : [type.type],
				type.description,
				type.optional,
				type.options ? type.get_argument_options() : undefined,
			);
		} else {
			arg = new Argument(typeof type === "object" ? type : [type]);
		}

		new_args[name] = arg;
	}

	return new_args;
}

function extend_command(user_command: UserCommand, file_path: string, parent_command?: Command) {
	const c = {
		...user_command,

		args: convert_args_to_argument(user_command.args),

		file_path: file_path,
		parent: parent_command,
		roles: check_inherit(user_command, InheritFlag.Roles) ? parent_command?.roles?.slice() : user_command.roles,
		users: check_inherit(user_command, InheritFlag.Users) ? parent_command?.users?.slice() : user_command.users,
		permissions: (check_inherit(user_command, InheritFlag.Permissions) ? parent_command : user_command)?.permissions,

		get_command_path() {
			const path: string[] = [];
			this.walk_parent_commands((command) => {
				path.push(command.cmd);
			});
			return path.reverse();
		},
		get_command_path_string() {
			return this.get_command_path().join(" ");
		},
		get_root_command() {
			// eslint-disable-next-line @typescript-eslint/no-this-alias
			let c = this;
			this.walk_parent_commands((command) => {
				c = command;
			});
			return c;
		},
		walk_commands(cb, skip_base = false) {
			if (!skip_base)
				cb(this);

			for (const sub of this.sub_commands ?? [])
				sub.walk_commands(cb, skip_base);
		},
		walk_parent_commands(cb, skip_base = false) {
			// eslint-disable-next-line @typescript-eslint/no-this-alias
			let c = this;

			if (!skip_base && cb(c) == true)
				return;

			while (c.parent) {
				c = c.parent;

				if (cb(c) == true)
					return;
			}
		},
	} as Command;

	const path = c.get_command_path();
	const path_str = c.get_command_path_string();
	const root = c.get_root_command();

	c.get_command_path = () => path;
	c.get_command_path_string = () => path_str;
	c.get_root_command = () => root;

	return c;
}

function extend_subcommand_command(command: Command, file_path: string) {
	if (!command.sub_commands)
		return;

	for (const i in command.sub_commands) {
		command.sub_commands[i] = extend_command(command.sub_commands[i], file_path, command);
		extend_subcommand_command(command.sub_commands[i], file_path);
	}
}

/**
 * Read and parse command from file.
 *
 * It only reads command from `export default` of file
 *
 * This will always load a new version of the file, to make reloading possible (modules are always cached), so this will accumulate memory when used
 * @param file_path The file path to read
 * @returns Ok(\<map of command name: command (its a map to contain sub commands too)\>), Err(\<error\>) on read/parse error
 */
export async function read_command_file(file_path: string): Promise<Result<typeof commands, string>> {
	const commands: Map<string, Command> = new Map();

	// TODO: find better method, this will memory leak slowly
	const user_command = (await import(`${file_path}?${Date.now()}`))?.default as UserCommand | undefined;
	if (!user_command)
		return Err(`'${file_path}' isn't a valid Command file or it doesn't exsits anymore`);

	const res = check_user_command(user_command, file_path);
	if (res.isErr()) {
		const err = res.error;
		if (typeof err === "string")
			return res.mapErr((e) => `Command file parse error: ${e}`);
		else {
			for (const e of err)
				log(LogLevels.ERROR, Sites.CMD_PARSER, `Sub command error: ${e}`);
		}
	}

	const command = extend_command(user_command, file_path);
	extend_subcommand_command(command, file_path);

	command.walk_commands((command) => {
		commands.set(command.get_command_path_string(), command);
	});

	return Ok(commands);
}

/**
 * Read and parse command from files inside `folder` and subfolders. Skips files/folders that start with "."
 *
 * It only reads command from `export default` of file
 *
 * This will always load a new version of the files, to make reloading possible (modules are always cached), so this will accumulate memory when used
 * @param folder The folder to walk and read all files
 * @returns Ok(\<map of command name: command\>), Err(\<error\>) on read/parse error
 */
export async function read_command_files(folder: string): Promise<Result<typeof commands, string>> {
	const commands: Map<string, Command> = new Map();

	folder = path.resolve(folder);

	const err = [];

	for (const file of await fs.readdir(folder, { withFileTypes: true })) {
		if (file.name[0] == ".")
			continue;

		const file_path = path.join(folder, file.name);

		if (file.isFile()) {
			const res = await read_command_file(file_path);
			if (res.isErr()) {
				err.push(res.error);
				continue;
			}

			res.value.forEach((v, k) => commands.set(k, v));
		} else if (file.isDirectory()) {
			const res = await read_command_files(file_path);
			if (res.isErr())
				return res;

			res.unwrap().forEach((v, k) => commands.set(k, v));
		}
	}

	if (err.length > 0)
		return Err(err.join("\n"));

	return Ok(commands);
}
