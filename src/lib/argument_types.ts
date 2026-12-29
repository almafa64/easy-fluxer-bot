import { Channel, GuildMember, Role } from "@fluxerjs/core";

/**
 * All argument types are stored here.
 *
 * Arguments are parsed to type in order by this array (e.g. argument type = ["number", "string"] --> first number is tried, then string)
 */
export const ArgumentLevels = ["role", "user", "channel", "boolean", "number", "string"] as const;

/**
 * Map for converting type names from {@link ArgumentLevels} to real types
 *
 * Must have an entry for all type names in {@link ArgumentLevels}
 */
export type ArgumentTypeMap = {
	string: string;
	number: number;
	boolean: boolean;
	user: GuildMember;
	channel: Channel;
	role: Role;
};

export type ArgumentType = typeof ArgumentLevels[number];
export type ArgumentTypes = readonly ArgumentType[];
export type UserArgumentTypes = ArgumentType | ArgumentTypes;

/** Get typescript type from {@link ArgumentTypeMap} with
 *   - value when T is {@link ArgumentType}
 *   - values when T is {@link ArgumentTypes}
 *   - if T is never[], then string type used
 */
type ResolveTypes<T extends UserArgumentTypes> = T extends ArgumentType ? ArgumentTypeMap[T]
	: T extends ArgumentTypes ? [T[number]] extends [never] ? string
		: ArgumentTypeMap[T[number] & ArgumentType]
	: never;

/** Get typescript type from {@link ArgumentTypeMap} with
 *   - value when T is {@link ArgumentType}
 *   - values when T is {@link ArgumentTypes}
 *   - .type when T is {@link UserArgument}
 */
export type ResolveArgument<T extends UserArgumentTypes | UserArgument> = T extends UserArgument<infer A>
	? ResolveTypes<A>
	: T extends UserArgumentTypes ? ResolveTypes<T>
	: never;

/** Filter options for string arguments */
export interface StringArgumentOptions {
	literals?: string[];
	min_length?: number;
	max_length?: number;
}

/** Filter options for number arguments */
export interface NumberArgumentOptions {
	literals?: number[];
	min?: number;
	max?: number;
}

/**
 * Map for getting option type with ArgumentType
 *
 * Must have an entry for all type names in {@link ArgumentLevels}
 */
type OptionsTypeMap = {
	string: StringArgumentOptions;
	number: NumberArgumentOptions;
	boolean: never;
	user: never;
	channel: never;
	role: never;
};

/** Get avaliable options keyed with type name for argument when argument.type is list from {@link OptionsTypeMap} (and remove never entries) */
export type ArgumentOptions<T extends ArgumentTypes> = {
	[K in T[number] as OptionsTypeMap[K] extends never ? never : K]?: OptionsTypeMap[K];
};

/** Get ...ArgumentOptions from {@link OptionsTypeMap}
 *   - single options when T is {@link ArgumentType}
 *   - dict of options when T is {@link ArgumentTypes}
 */
export type ResolveOption<T extends UserArgumentTypes> = T extends ArgumentType ? OptionsTypeMap[T]
	: T extends ArgumentTypes ? ArgumentOptions<T>
	: never;

// TODO: builder
/**
 * Class to use more complex arguments for command definition
 */
export class UserArgument<const T extends UserArgumentTypes = UserArgumentTypes> {
	/**
	 * @param type Type(s) to limit this argument to (on empty list it uses "string")
	 * @param description Description to show in help menu
	 * @param optional `true` to mark this argument as optional, `false` or `undefined` otherwise
	 * @param options Use it to limit accepted values. If single type is used --> { option: value }. If multile types --> { type_name: { option: value } }
	 */
	constructor(
		public type: T,
		public description?: string,
		public optional?: boolean,
		public options?: ResolveOption<T>,
	) {}

	private is_type_array(): this is UserArgument<ArgumentTypes> {
		return Array.isArray(this.type);
	}

	/**
	 * Get options from argument
	 * @returns dict of options, key is argument type name
	 */
	get_argument_options() {
		if (!this.options)
			return {};

		let arg_options: ArgumentOptions<ArgumentTypes> = {};

		if (this.is_type_array())
			arg_options = this.options;
		else {
			if (this.type === "string" || this.type === "number") {
				// dont want extra ifs to remove the union so this will do
				// eslint-disable-next-line @typescript-eslint/no-explicit-any
				(arg_options as unknown as any)[this.type] = this.options;
			}
		}

		return arg_options;
	}
}

/** Union of all possible UserArgument\<T\> */
export type AnyUserArgument =
	| {
		[K in ArgumentType]: UserArgument<K>;
	}[ArgumentType]
	| UserArgument<ArgumentTypes>;

export class Argument<const T extends ArgumentTypes = ArgumentTypes> extends UserArgument<T> {
	constructor(
		public override type: T,
		description?: string,
		optional?: boolean,
		options?: ResolveOption<T>,
	) {
		super(type, description, optional, options);
	}

	override get_argument_options() {
		return (this.options ?? {}) as ArgumentOptions<ArgumentTypes>;
	}

	types_to_string() {
		return `*${this.type.join("* | *")}*`;
	}
}

export type UserArgumentSchema = Record<string, UserArgumentTypes | AnyUserArgument>;
export type ArgumentSchema = Record<string, Argument>;
