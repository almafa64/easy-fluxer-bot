import { Message, MessagePayload, PermissionsBitField } from "@fluxerjs/core";
import { Command } from "./command_types.ts";
import { Argument, ArgumentTypes } from "./argument_types.ts";
import * as dotenv from "dotenv";
import { log, LogLevels, Sites } from "./logging.ts";

dotenv.config();

const prefix = process.env.PREFIX!;
if (!prefix) {
	log(LogLevels.ERROR, Sites.BOT, "no prefix set!");
	process.exit(1);
}

const token = process.env.TOKEN!;
if (!token) {
	log(LogLevels.ERROR, Sites.BOT, "no token set!");
	process.exit(1);
}

let url = process.env.URL!;
if (!url) {
	log(LogLevels.INFO, Sites.BOT, "no url set, using https://fluxer.com");
	url = "https://fluxer.com";
}

export const get_token = () => token;
export const get_url = () => url;
export const get_prefix = () => prefix;

export type SplitAtCallback = (str: string, max_length: number, at: string) => Generator<[number, number], void, void>;

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function getRandomInt(min: number, max: number) {
	min = Math.ceil(min);
	max = Math.floor(max);
	return Math.floor(Math.random() * (max - min + 1)) + min;
}

function* split_at_indexes(str: string, max_length: number, at: string): ReturnType<SplitAtCallback> {
	if (str.length <= max_length) {
		yield [0, str.length];
		return;
	}

	let msg_start_index = 0;
	while (msg_start_index < str.length) {
		const current_max_msg = str.slice(msg_start_index, msg_start_index + max_length);
		let current_msg_part_end_index = 0;

		if (current_max_msg.length < msg_start_index + max_length)
			current_msg_part_end_index = current_max_msg.length;
		else {
			current_msg_part_end_index = current_max_msg.lastIndexOf(at);

			if (current_msg_part_end_index === -1)
				current_msg_part_end_index = current_max_msg.length;
			else if (current_msg_part_end_index <= at.length)
				current_msg_part_end_index = current_max_msg.length;
		}

		yield [msg_start_index, msg_start_index + current_msg_part_end_index];

		msg_start_index += current_msg_part_end_index;
	}
}

export async function send_with_split_at(
	message: Message,
	str: string,
	at: string,
	cb: SplitAtCallback = split_at_indexes,
) {
	const max_length = MessagePayload.ContentMaxLength;

	for (const [start, end] of cb(str, max_length, at))
		await message.send(str.slice(start, end).trim());
}

export async function reply_with_split_at(
	message: Message,
	str: string,
	at: string,
	reply_parts = false,
	cb: SplitAtCallback = split_at_indexes,
) {
	const max_length = MessagePayload.ContentMaxLength;

	for (const [start, end] of cb(str, max_length, at)) {
		const n_message = await message.reply(str.slice(start, end).trim());

		if (reply_parts)
			message = n_message;
	}
}

export function permissions_to_name(permissions: bigint) {
	return new PermissionsBitField(permissions).toArray();
}

export function arg_type_to_string(arg_type: ArgumentTypes) {
	if (arg_type instanceof Argument)
		arg_type = arg_type.type;

	return `*${Array.isArray(arg_type) ? arg_type.join("* | *") : arg_type.toString()}*`;
}

export function command_sorter(a: Command, b: Command) {
	return a.get_command_path_string().localeCompare(b.get_command_path_string(), undefined, { sensitivity: "base" });
}
