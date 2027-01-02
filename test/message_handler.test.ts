import { describe, it, TestContext } from "node:test";
import { None, OptionSomeType, Some } from "ts-results-es";
import { parse_prefix_command } from "#root/src/lib/message_handler.ts";

describe("message_handler.parse_prefix_command()", () => {
	const somne = (command: string, args: string[]) => Some({ command, args });

	function normal_tests(tests: Record<string, OptionSomeType<ReturnType<typeof parse_prefix_command>>>) {
		for (const [content, res] of Object.entries(tests)) {
			const args_str = res.args.length == 0 ? "" : `'${res.args.join("', '")}'`;

			it(`should return Some({'${res.command}', [${args_str}]) for ('${content}', '!')`, (t: TestContext) => {
				t.assert.deepStrictEqual(parse_prefix_command(content, "!"), somne(res.command, res.args));
			});
		}
	}

	it("should return None when prefix is not found", (t: TestContext) => {
		t.assert.deepStrictEqual(parse_prefix_command("testing", "!"), None);
	});

	it("should return None when content empty after prefix removal", (t: TestContext) => {
		t.assert.deepStrictEqual(parse_prefix_command("", "!"), None);
		t.assert.deepStrictEqual(parse_prefix_command("!", "!"), None);
	});

	describe("normal command and argument parsing", () => {
		normal_tests({
			"!test": { command: "test", args: [] },
			"!test arg1": { command: "test", args: ["arg1"] },
			"!test arg1 arg2": { command: "test", args: ["arg1", "arg2"] },
			" !test ": { command: "test", args: [] },
			" !test arg1 ": { command: "test", args: ["arg1"] },
			"\t!test\t": { command: "test", args: [] },
			"\t!test\targ1\t": { command: "test", args: ["arg1"] },
		});
	});

	describe("long string argument parsing", () => {
		normal_tests({
			'!test "long arg1"': { command: "test", args: ["long arg1"] },
			'!test  "long   arg1" ': { command: "test", args: ["long   arg1"] },
			'!test " long   arg1 " ': { command: "test", args: ["long   arg1"] },
			'!test\t"\tlong\t\targ1\t"\t': { command: "test", args: ["long\t\targ1"] },
			//'!test "arg1""arg2"': { command: "test", args: ["arg1", "arg2"] }, // TODO: solve this
			'!test "arg1" "arg2"': { command: "test", args: ["arg1", "arg2"] },
			'!test "arg1"\t"arg2"': { command: "test", args: ["arg1", "arg2"] },
		});
	});

	describe("keyword argument parsing", () => {
		normal_tests({
			"!test arg1:value1 arg2:value2": { command: "test", args: ["arg1:value1", "arg2:value2"] },
			'!test arg1:"value1" arg2:" value2 "': { command: "test", args: ["arg1:value1", "arg2:value2"] },
			'!test "arg1:value1" "arg2: value2 "': { command: "test", args: ["arg1:value1", "arg2: value2"] },
			'!test arg1:"value1" arg2:"\tvalue2\t"': { command: "test", args: ["arg1:value1", "arg2:value2"] },
			'!test "arg1:value1" "arg2:\tvalue2\t"': { command: "test", args: ["arg1:value1", "arg2:\tvalue2"] },
			'!test " arg1:value1\t" " arg2:\tvalue2\t"': { command: "test", args: ["arg1:value1", "arg2:\tvalue2"] },
		});
	});
});
