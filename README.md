# "Easy" Fluxer Bot

A somewhat modular prebuilt bot for [fluxer](https://fluxer.com) servers with custom command support.

It can handle command file parsing, command message parsing (classic prefix commands from pre slash command discord),
reply command errors, has builtin help and reload commands.

## Usage

### Commands

Create command files inside `commands` (there is 2 builtin command that can be used as an example).

Example command file (e.g. `commands/hello.ts` (it supports `.js` too, but types are better))

```ts
import { create_command, UserArgument } from "#root/src/lib/command_handler.ts";

export default create_command({
	cmd: "hello",
	help: "Says hi to you or `name` if defined",
	args: {
		"name": new UserArgument("string", "Any name", true),
	},
	execute: async (message, args) => {
		// get guild from message
		const guild = (await message.resolveGuild())!;

		// use name from arguments, otherwise get author's name
		let name = args.name ?? (await guild.members.resolve(message.author.id)).displayName;

		await message.reply(`Hi ${name}`);
	},
});
```

### Running

1. Copy/rename `.env.sample` to `.env` and modify it.
2. _optional_: Edit `src/lib/config.ts`
3. Run `npm run example` to start example script or run `npm run main` to start `src/index.ts`

## Commiting

Yes this isn't a deno project, sadly deno team announced its end of development (hopefully it'll live through open
source). Anyway I like deno's formatter, so there is a `deno.json` for formatting configs, but this project doesn't uses
any other deno tool.

Before any commit (more importantly before PRs) please run the following commands

1. `npm run lint` or run vscode task `eslint: lint whole fodler` to get every possible lint error (and fix them!).
2. `npm run test` to run \*.test.\* files inside `src/lib` folder.
3. `npm run fmt` or `deno fmt` from project's root directory. (and there is a `.vscode/settings.json` with a preset
   formatter (needed [extension](https://marketplace.visualstudio.com/items?itemName=jkillian.custom-local-formatters))
   to use `deno fmt` when formatting files)

First two have a one command variant: `npm run check`.

## Background info

Warning: yapping

After a lot of discord backlash, me and friends started searching for other alternative platforms, and found
[Fluxer](https://fluxer.com). It's really great, and we can even host our own fluxer server. But we had our own bots on
discord, so they need porting. This is why I did this project.

At first it just used a builtin `fluxer.js` message parsing and a big switch of commands. And it heavly snowballed into
this monstrosity. I regret to not commit anything before the first big commit, there were so many rewrites and changes
in how things were handled as the scope grew.
