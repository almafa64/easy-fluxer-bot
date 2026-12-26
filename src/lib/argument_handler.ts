import { Guild } from "@fluxerjs/core";
import {
	AnyArgument,
	Argument,
	ArgumentLevels,
	ArgumentSchema,
	ArgumentType,
	ArgumentTypeMap,
	ArgumentTypes,
	NumberArgumentOptions,
	StringArgumentOptions,
} from "./argument_types.ts";
import { Err, None, Ok, Option, Result, Some } from "ts-results-es";
import { SnowflakeUtil } from "@fluxerjs/util";
import { Command, CommandArgs } from "./command_types.ts";
import { arg_type_to_string } from "./utils.ts";

const _arg_levels = ArgumentLevels.reduce((res, cur, i) => ({ ...res, [cur]: i }), {} as Record<ArgumentType, number>);

/** Sort {@link ArgumentType} based on their level definitions in {@link ArgumentLevels} */
export function arg_type_sorter(a: ArgumentType, b: ArgumentType) {
	return _arg_levels[a] - _arg_levels[b];
}

/**
 * Tries to convert {@link arg_value} to {@link arg_type} using {@link ArgumentTypeMap}
 *
 * - `boolean` accepts "0", "1", "false" and "true" too
 * - `user | role | channel` are fetched from {@link guild}
 * @param guild Only used for "user" | "role" | "channel", but don't want to handle undefined here
 * @returns Some(<arg_value parsed and typed with real typescript type>), None on parse error
 */
async function convert_arg_to_type(
	arg_type: ArgumentType,
	arg_value: string,
	guild: Guild,
): Promise<Option<ArgumentTypeMap[ArgumentType]>> {
	switch (arg_type) {
		case "string":
			return Some(arg_value);
		case "number": {
			const n = Number(arg_value);
			if (!isNaN(n))
				return Some(n);
			break;
		}
		case "boolean":
			arg_value = arg_value.toLowerCase();

			if (arg_value === "1")
				arg_value = "true";
			else if (arg_value === "0")
				arg_value = "false";

			if (arg_value === "true")
				return Some(true);
			if (arg_value === "false")
				return Some(false);
			break;
		case "user": {
			const snowflakes = /^<@(\d{15,19})>$/.exec(arg_value);
			if (!snowflakes)
				break;
			const snowflake = snowflakes[1];

			if (!SnowflakeUtil.isValid(snowflake))
				break;
			return Some(await guild.members.fetch(snowflake));
		}
		case "channel": {
			const snowflakes = /^<#(\d{15,19})>$/.exec(arg_value);
			if (!snowflakes)
				break;
			const snowflake = snowflakes[1];

			if (!SnowflakeUtil.isValid(snowflake))
				break;
			return Option.fromNullish((await guild.fetchChannels()).find((e) => e.id === snowflake));
		}
		case "role": {
			const snowflakes = /^<@&(\d{15,19})>$/.exec(arg_value);
			if (!snowflakes)
				break;
			const snowflake = snowflakes[1];

			if (!SnowflakeUtil.isValid(snowflake))
				break;
			return Option.fromNullish((await guild.fetchRoles()).find((e) => e.id === snowflake));
		}
	}

	return None;
}

/**
 * Tries to convert {@link arg_value} to one of {@link arg_types} in order using {@link ArgumentTypeMap}
 * @param guild Only used for "user" | "role" | "channel", but don't want to handle undefined here
 * @returns Some(<arg_value parsed and typed with real typescript type>), None on parse error
 */
async function convert_arg_to_types(
	arg_types: ArgumentTypes,
	arg_value: string,
	guild: Guild,
): ReturnType<typeof convert_arg_to_type> {
	arg_types = Array.isArray(arg_types) ? arg_types : [arg_types];

	for (const type of arg_types) {
		const typed_arg = await convert_arg_to_type(type, arg_value, guild);
		if (typed_arg.isSome())
			return typed_arg;
	}

	return None;
}

/**
 * Handles keyword arguments (e.g. arg5:"test" --> command.args["args5"] = "test" (only for visualization))
 * @param command_args list of [arg name, arg type | Argument] tuple from Command
 * @param args list of string argument values from parse_prefix_command
 * @returns Ok(\<list of (string or undefined) argument values without keywords\>), Err(\<error\>) on parsing error
 */
function handle_keyword_args(
	command_args: [string, ArgumentSchema[string]][],
	args: string[],
): Result<typeof new_args, string> {
	const new_args: (string | undefined)[] = [];
	new_args.length = command_args.length;

	let prev_keyword = undefined;
	for (let i = 0; i < command_args.length; i++) {
		const arg = args[i];

		if (!arg)
			continue;

		const colon = arg.indexOf(":");
		if (colon === -1) {
			if (prev_keyword) {
				return Err(
					`Cannot use non keyword argument '${arg}' (${command_args[i][0]}) after a keyword argument '${prev_keyword}'`,
				);
			}

			new_args[i] = arg;
			continue;
		}

		const keyword = arg.slice(0, colon);
		const keyword_index = command_args.findIndex((v) => v[0] === keyword);
		if (keyword_index === -1)
			continue;

		if (keyword_index < i && new_args[keyword_index]) {
			return Err(
				`Cannot use keyword argument '${arg}' on already defined argument '${args[keyword_index]}' (${
					command_args[keyword_index][0]
				})`,
			);
		}

		new_args[keyword_index] = arg.slice(colon + 1);
		prev_keyword = arg;
	}

	return Ok(new_args);
}

function check_string_argument_options(options: StringArgumentOptions, arg_value: string): Result<void, string> {
	if (options.literals) {
		if (!options.literals.includes(arg_value))
			return Err(`'${arg_value}' isn't included in valid values ['${options.literals.join("', '")}']`);
	}

	if (options.min_length) {
		if (arg_value.length < options.min_length)
			return Err(`'${arg_value}' length (${arg_value.length}) is lesser than ${options.min_length}`);
	}

	if (options.max_length) {
		if (arg_value.length > options.max_length)
			return Err(`'${arg_value}' length (${arg_value.length}) is greater than ${options.max_length}`);
	}

	return Ok.EMPTY;
}

function check_number_argument_options(options: NumberArgumentOptions, arg_value: number): Result<void, string> {
	if (options.literals) {
		if (!options.literals.includes(arg_value))
			return Err(`'${arg_value}' isn't included in valid values ['${options.literals.join("', '")}']`);
	}

	if (options.min) {
		if (arg_value < options.min)
			return Err(`'${arg_value}' is lesser than ${options.min}`);
	}

	if (options.max) {
		if (arg_value > options.max)
			return Err(`'${arg_value}' is greater than ${options.max}`);
	}

	return Ok.EMPTY;
}

function check_argument_options(
	arg: AnyArgument,
	arg_value: ArgumentTypeMap[ArgumentType],
): Result<void, string> {
	const arg_options = arg.get_argument_options();

	if (typeof arg_value === "string")
		return check_string_argument_options(arg_options["string"] ?? {}, arg_value);
	else if (typeof arg_value === "number")
		return check_number_argument_options(arg_options["number"] ?? {}, arg_value);

	return Ok.EMPTY;
}

/**
 * Creates a dictionary of argument name: typescript typed argument value from {@link args} for {@link command}
 * @param command Command thats being run
 * @param args list of string argument values from parse_prefix_command
 * @param guild Only used for "user" | "role" | "channel", but don't want to handle undefined here
 * @returns Ok(\<dict of args to pass to `command.execute()`\>), Err(\<error\>) on parsing error
 */
export async function create_args_object(
	command: Command,
	args: string[],
	guild: Guild,
): Promise<Result<typeof args_object, string>> {
	const args_object: CommandArgs<ArgumentSchema> = {};

	if (!command.args)
		return Ok(args_object);

	const command_args = Object.entries(command.args);

	const res = handle_keyword_args(command_args, args);
	if (res.isErr())
		return res;

	const arg_values = res.value;

	for (let i = 0; i < command_args.length; i++) {
		let [arg_name, arg_type] = command_args[i];
		const arg_value = arg_values[i];
		let _type: ArgumentTypes;

		if (!arg_value) {
			if (!(arg_type instanceof Argument && arg_type.optional))
				return Err(`Required argument '${arg_name}' was not given`);
			continue;
		}

		if (arg_type instanceof Argument)
			_type = arg_type.type;
		else
			_type = arg_type;

		const real_value_res = (await convert_arg_to_types(_type, arg_value, guild))
			.toResult(
				`Couldn't convert **${arg_name}**: \`${arg_value}\` to any of the defined types [${arg_type_to_string(_type)}]`,
			);

		if (real_value_res.isErr())
			return real_value_res;

		if (arg_type instanceof Argument) {
			const res = check_argument_options(arg_type, real_value_res.value);
			if (res.isErr())
				return res.mapErr((e) => `Argument '${arg_name}' error: ${e}`);
		}

		args_object[arg_name] = real_value_res.value;
	}

	return Ok(args_object);
}
