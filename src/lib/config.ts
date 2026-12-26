import * as path from "path";

export type GlobalConfigs = {
	debug: boolean;
};

export type LogConfigs = {
	log_dir: string;
	time_format?: string;
};

export type CommandConfigs = {
	commands_dir: string;
};

export type AppConfig = {
	global_configs: GlobalConfigs;
	log_configs: LogConfigs;
	commands_configs: CommandConfigs;
};

let command_dir = path.resolve("./commands");
if (path.basename(path.dirname(command_dir)) === "src")
	command_dir = path.resolve("../commands");

let log_dir = path.resolve("./log");
if (path.basename(path.dirname(command_dir)) === "src")
	log_dir = path.resolve("../log");

// ----- modify these -----

const global_config: AppConfig = {
	commands_configs: {
		commands_dir: command_dir,
	},
	global_configs: {
		debug: true,
	},
	log_configs: {
		log_dir: log_dir,
		time_format: "yyyy-mm-dd HH:MM:ss",
	},
};

// ----- stop -----

export function get_config() {
	return global_config;
}
