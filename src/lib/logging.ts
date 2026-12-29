import * as path from "path";
import * as fs from "fs";
import ansis, { Ansis, blue, gray, red, yellow } from "ansis";
import { get_config } from "./config.ts";
import dateFormat from "dateformat";

// ----- config -----

export enum LogLevels {
	DEBUG = "DEBUG",
	INFO = "INFO",
	WARNING = "WARN",
	ERROR = "ERROR",
}

const log_level_colors: { [K in keyof typeof LogLevels]: Ansis } = {
	DEBUG: gray,
	INFO: blue,
	WARNING: yellow.bold,
	ERROR: red.bold,
};

export enum Sites {
	BOT = "BOT",
	CMD_HANDLER = "CMD",
	CMD_PARSER = "PARSE",
}

// ----- code -----

const LONGEST_LEVEL_LENGTH = Math.max(...Object.values(LogLevels).map((v) => v.length));
const LONGEST_SITE_LENGTH = Math.max(...Object.values(Sites).map((v) => v.length));

function format_date(date: Date, fmt?: string) {
	// only use fmt if there is at least one char
	// eslint-disable-next-line @typescript-eslint/strict-boolean-expressions
	return fmt ? dateFormat(date, fmt) : date.toISOString();
}

function get_log_name() {
	return "latest.log";
}

/**
 * @param name if undefined, creates a log file based on {@link get_log_name}
 */
export function create_new_log(name?: string) {
	const LOGS_DIR_PATH = get_config().log_configs.log_dir;

	fs.mkdirSync(LOGS_DIR_PATH, { recursive: true });

	return fs.openSync(path.join(LOGS_DIR_PATH, name ?? get_log_name()), "w");
}

let _log_file_handle: number | undefined = undefined;
function setup_logging() {
	// handle must be bigger than 0
	// eslint-disable-next-line @typescript-eslint/strict-boolean-expressions
	if (_log_file_handle)
		return _log_file_handle;

	_log_file_handle = create_new_log();
	return _log_file_handle;
}

/**
 * Log msg to console and into a file
 * @param msh text to tee
 * @param file_handle if undefined, creates a log file based on {@link get_log_name}
 * @param only_file if true then this wont print to stdout, otherwise it prints
 */
export function tee(msg: string, file_handle?: number, only_file = false) {
	if (!only_file)
		console.log(msg);

	const encoder = new TextEncoder();
	const data = encoder.encode(ansis.strip(msg) + "\n");

	// handle must be bigger than 0
	// eslint-disable-next-line @typescript-eslint/strict-boolean-expressions
	if (!file_handle)
		file_handle = setup_logging();

	fs.writeSync(file_handle, data);
}

function color_level(level: LogLevels) {
	const key = Object.keys(LogLevels)[Object.values(LogLevels).indexOf(level)];
	return log_level_colors[key as keyof typeof log_level_colors]`${level}`;
}

/**
 * Logs to console and log file in format `"[ISO 8601 format time] [<level>]<padding space if needed> [<site>]<padding space if needed> <job>"` (time is UTC timezone)
 * @param file_handle if undefined, creates a log file based on {@link get_log_name}
 */
export function log(level: LogLevels, site: Sites, job: string, file_handle?: number) {
	const date = new Date();
	const fmt = get_config().log_configs.time_format;
	tee(
		`[${gray(format_date(date, fmt))}] [${color_level(level)}]${
			" ".padEnd(LONGEST_LEVEL_LENGTH - level.length + 1)
		}[${site}]${" ".padEnd(LONGEST_SITE_LENGTH - site.length + 1)}${job}`,
		file_handle,
		level === LogLevels.DEBUG && !get_config().global_configs.debug,
	);
}
