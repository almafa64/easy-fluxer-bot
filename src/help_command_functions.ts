import { Command } from "./lib/command_types.ts";
import {
	AnyArgument,
	Argument,
	ArgumentSchema,
	NumberArgumentOptions,
	StringArgumentOptions,
} from "./lib/argument_types.ts";
import { arg_type_to_string, command_sorter, get_prefix, permissions_to_name } from "./lib/utils.ts";
import { generate_command_usage } from "./lib/command_handler.ts";

const PREFIX = get_prefix();

export function generate_string_argument_options(options: StringArgumentOptions) {
	let out = "";

	if (options.literals)
		out = `Usable values: '${options.literals.join("', '")}'`;
	else
		out = `Length range: from ${options.min_length ?? "-infinite"} to ${options.max_length ?? "+infinite"}`;

	return out;
}

export function generate_number_argument_options(options: NumberArgumentOptions) {
	let out = "";

	if (options.literals)
		out = `Usable values: '${options.literals.join("', '")}'`;
	else
		out = `Usable range: from ${options.min ?? "-infinite"} to ${options.max ?? "+infinite"}`;

	return out;
}

export function generate_argument_options(arg: AnyArgument, indent = 0) {
	let out = "";

	const l1 = " ".repeat((indent + 0) * 2);

	const arg_options = arg.get_argument_options();
	const option_outputs: [string, string][] = [];

	for (const [_type, options] of Object.entries(arg_options)) {
		const type = _type as keyof typeof arg_options;

		if (type === "string")
			option_outputs.push([type, generate_string_argument_options(options as StringArgumentOptions)]);
		else if (type === "number")
			option_outputs.push([type, generate_number_argument_options(options as NumberArgumentOptions)]);
	}

	if (option_outputs.length === 1)
		out = option_outputs[0][1];
	else if (option_outputs.length > 1)
		out = `\n${l1}- ${option_outputs.map(([type, opts]) => `*${type}*: ${opts}`).join(`\n${l1}- `)}`;

	return out;
}

export function generate_command_arguments(args: ArgumentSchema, indent = 0) {
	let out = "__arguments__:";

	const l1 = " ".repeat((indent + 0) * 2);
	const l2 = " ".repeat((indent + 1) * 2);

	for (let [arg_name, arg_type] of Object.entries(args)) {
		let desc = "";
		let opt = false;
		let options = "";

		if (arg_type instanceof Argument) {
			desc = arg_type.description ? `: ${arg_type.description}` : "";
			opt = arg_type.optional ?? false;
			options = generate_argument_options(arg_type, indent + 2);

			arg_type = arg_type.type;
		}

		const f = opt ? "*" : "**";
		out += `\n${l1}- ${f}${arg_name}${f} (${arg_type_to_string(arg_type)})${desc}`;

		if (options != "")
			out += `\n${l2}- options: ${options}`;
	}

	return out;
}

export function generate_command_help(command: Command, compact?: boolean, indent = 0) {
	if (command.help === false)
		return "";

	// ! = prefix

	/** compact
	 * 1. (nothing)  - !<cmd name>
	 * 2. (cmd help) - !<cmd name>: <cmd help>
	 */

	/* full
	 * 1. (nothing)       - !<cmd name>
	 * 2. (cmd help)      - !<cmd name>: <cmd help>
	 * 3. (args)            - usage: !<cmd name> <arg_required> <arg_options> [arg_optional]
	 *                      - args:
	 * 3.1. (no desc)         - arg_required (arg type list)
	 * 3.2. (with desc)       - arg_optional (arg type list): <arg_optional desc>
	 * 3.3. (1 type options)  - arg_options (arg type)
	 * 3.3.1. (literal)         - options: Usable values: list of literals
	 * 3.3.2. (range)           - options: ... range: from (min | -infintie) to (max | +infinite)
	 * 3.4. (1< type options) - arg_options (arg type list)
	 *                          - options:
	 *                            - arg type: options (see 3.3)
	 * 4. (roles)           - roles: <role list>
	 * 5. (users)           - users: <user list>
	 * 6. (perms)           - permissions: <perm list>
	 */

	let out = "";
	const full_cmd = command.get_command_path().join(" ");

	const l1 = " ".repeat((indent + 0) * 2);
	const l2 = " ".repeat((indent + 1) * 2);

	if (command.execute) {
		out += `\n${l1}- **${PREFIX}${full_cmd}**`;

		if (command.help && command.help != "")
			out += `: ${command.help}`;

		if (!compact) {
			out += `\n${l2}- ${generate_command_usage(command)}`;

			if (command.args && Object.entries(command.args).length > 0)
				out += `\n${l2}- ${generate_command_arguments(command.args, indent + 2)}`;

			if (command.roles)
				out += `\n${l2}- __roles__: ${command.roles.join(", ")}`;

			if (command.users)
				out += `\n${l2}- __users__: ${command.users.join(", ")}`;

			if (command.permissions)
				out += `\n${l2}- __permissions__: ${permissions_to_name(command.permissions).join(", ")}`;
		}

		indent++;
	}

	for (const sub of command.sub_commands?.sort(command_sorter) ?? [])
		out += generate_command_help(sub, compact, indent);

	return out;
}
