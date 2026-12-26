import { Message, PermissionFlags } from "@fluxerjs/core";
import { ArgumentSchema, ResolveArgument } from "./argument_types.ts";

export type CommandHelpGenerator = (command: Command, compact?: boolean, indent?: number) => string;

/** Make object with T's keys and resolved typescript argument type */
export type CommandArgs<T extends ArgumentSchema> = {
	[K in keyof T]: ResolveArgument<T[K]>;
};

export enum InheritFlag {
	None = 0,
	Users = 1 << 0,
	Roles = 1 << 1,
	Permissions = 1 << 2,
	All = Users | Roles | Permissions,
}

export interface UserCommand<T extends ArgumentSchema = ArgumentSchema> {
	/** Name of command */
	cmd: string;

	/** Help string to show on help menu. `false` to hide it */
	help?: false | string;

	/** Only allow role IDs or names to use this command */
	roles?: string[];

	/** Only allow user IDs or names to use this command */
	users?: string[];

	/**
	 * Only allow members with these permissions ({@link PermissionFlags}) to use this command
	 *
	 * For multiple permissions, or (|) the flags together
	 */
	permissions?: typeof PermissionFlags[keyof typeof PermissionFlags];

	/** Inherit users/roles/permissions from parent command. Only usable on sub commands */
	inherit?: InheritFlag;

	/**
	 * Define arguments for the command with this, order is preserved, (e.g. first defined argument will be the first in a fluxer message too)
	 */
	args?: T;

	/** list of commands to child below this command */
	sub_commands?: UserCommand[];

	/**
	 * Code to run when Command is triggered
	 * @param message the user's Fluxer message that called this Command
	 * @param args arguments which were passed by user, contains the same fields that {@link UserCommand.args} has
	 */
	execute?(
		message: Message,
		args: CommandArgs<T>,
	): Promise<void>;

	/**
	 * Runs from in-memory Command before reloading Command
	 */
	pre_reload?(): void;

	/**
	 * Runs from newly reloaded Command
	 */
	post_reload?(): void;

	/**
	 * Runs only at first creation of Command
	 */
	setup?(): void;
}

// TODO: it would be easier for codebase if single type options got converted to dict of options
// TODO: it would be easier for codebase if normal types got converted into Argument

export interface Command<T extends ArgumentSchema = ArgumentSchema> extends UserCommand<T> {
	sub_commands?: Command[];

	file_path: string;
	parent?: Command;

	/** This by default gets cached at first creation with {@link extend_command} */
	get_command_path(): string[];
	/** This by default gets cached at first creation with {@link extend_command} */
	get_command_path_string(): string;
	/** This by default gets cached at first creation with {@link extend_command} */
	get_root_command(): Command;

	walk_commands(cb: (command: Command) => boolean | void, skip_base?: boolean): void;
	walk_parent_commands(cb: (command: Command) => boolean | void, skip_base?: boolean): void;
}
