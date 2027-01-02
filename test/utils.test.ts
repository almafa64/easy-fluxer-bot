import { describe, it, TestContext } from "node:test";
import * as utils from "#root/src/lib/utils.ts";
import { Message, PermissionFlags } from "@fluxerjs/core";
import { Command } from "#root/src/lib/command_types.ts";

describe("utils env", () => {
	const funcs = [
		utils.get_token,
		utils.get_prefix,
		utils.get_url,
	];

	for (const func of funcs) {
		it(`${func.name}() should return a non empty string`, (t: TestContext) => {
			t.assert.strictEqual(typeof func(), "string");
			t.assert.ok(func().length > 0);
		});
	}
});

describe("utils.permissions_to_name()", () => {
	it("should return empty array for empty permissions", (t: TestContext) => {
		t.assert.deepStrictEqual(utils.permissions_to_name(0n), []);
	});

	it("should return [Administrator] for administrator flag", (t: TestContext) => {
		t.assert.deepStrictEqual(utils.permissions_to_name(PermissionFlags.Administrator), ["Administrator"]);
	});
});

describe("utils.command_sorter()", () => {
	it("should sort {cmd: 'te'} before {cmd: 'test'}", (t: TestContext) => {
		t.assert.strictEqual(
			utils.command_sorter(
				{ get_command_path_string: () => "te" } as unknown as Command,
				{ get_command_path_string: () => "test" } as unknown as Command,
			),
			-1,
		);
	});

	it("should sort {cmd: 'TeSt All'} before {cmd: 'TEST fIle'}", (t: TestContext) => {
		t.assert.strictEqual(
			utils.command_sorter(
				{ get_command_path_string: () => "TeSt All" } as unknown as Command,
				{ get_command_path_string: () => "TEST fIle" } as unknown as Command,
			),
			-1,
		);
	});
});

describe("utils.send_with_split_at() (default callback)", () => {
	it("should return input string if its shorter than max length of one part", async (t: TestContext) => {
		await utils.send_with_split_at(
			{ send: (e: string) => t.assert.strictEqual(e, "") } as unknown as Message,
			"",
			"\n",
			undefined,
			10,
		);

		await utils.send_with_split_at(
			{ send: (e: string) => t.assert.strictEqual(e, "testing") } as unknown as Message,
			"testing",
			"",
			undefined,
			10,
		);

		await utils.send_with_split_at(
			{ send: (e: string) => t.assert.strictEqual(e, "t\nest\nin\ng") } as unknown as Message,
			"t\nest\nin\ng",
			"\n",
			undefined,
			10,
		);
	});

	it("should split at any character at max length of one part if separator is empty", async (t: TestContext) => {
		const msgs: string[] = [];

		await utils.send_with_split_at(
			{ send: (e: string) => msgs.push(e) } as unknown as Message,
			"testing1\ntesting2testing3\ntesting4",
			"",
			undefined,
			10,
		);

		t.assert.deepStrictEqual(msgs, ["testing1\nt", "esting2tes", "ting3\ntest", "ing4"]);
	});

	it("should split at separator when input string is longer than max length of one part", async (t: TestContext) => {
		const msgs: string[] = [];

		await utils.send_with_split_at(
			{ send: (e: string) => msgs.push(e) } as unknown as Message,
			"testing1\ntesting2\ntesting3",
			"\n",
			undefined,
			10,
		);

		t.assert.deepStrictEqual(msgs, ["testing1", "testing2", "testing3"]);
	});

	it("should split at any character when input string is longer than max length of one part and no separator is found", async (t: TestContext) => {
		const msgs: string[] = [];

		await utils.send_with_split_at(
			{ send: (e: string) => msgs.push(e) } as unknown as Message,
			"testing1\ntesting2testing3\ntesting4\ntesting\n5te\nsting6",
			"\n",
			undefined,
			10,
		);

		t.assert.deepStrictEqual(msgs, ["testing1", "testing2t", "esting3", "testing4", "testing", "5te", "sting6"]);
	});
});
