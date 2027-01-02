import { Argument, ArgumentOptions, ArgumentTypes, UserArgument } from "#root/src/lib/argument_types.js";
import { describe, it, TestContext } from "node:test";

describe("UserArgument", () => {
	describe(".get_argument_options()", () => {
		it("should return {} for undefined options", (t: TestContext) => {
			const arg_single = new UserArgument("number");
			const arg_multi = new UserArgument(["number", "string"]);

			t.assert.deepStrictEqual(arg_single.get_argument_options(), {});
			t.assert.deepStrictEqual(arg_multi.get_argument_options(), {});
		});

		it("should return {'number': ...} for single number type", (t: TestContext) => {
			const arg_single = new UserArgument("number", undefined, undefined, { literals: [69] });

			t.assert.deepStrictEqual(
				arg_single.get_argument_options(),
				{ "number": { literals: [69] } } as ArgumentOptions<ArgumentTypes>,
			);
		});

		it("should return {'number': ..., 'string': ...} for number | string type", (t: TestContext) => {
			const arg_multi = new UserArgument(["number", "string"], undefined, undefined, {
				string: { literals: ["test"] },
				number: { literals: [69] },
			});

			t.assert.deepStrictEqual(
				arg_multi.get_argument_options(),
				{ string: { literals: ["test"] }, number: { literals: [69] } } as ArgumentOptions<ArgumentTypes>,
			);
		});
	});
});

describe("Argument", () => {
	describe(".get_argument_options()", () => {
		it("should return {} for undefined options", (t: TestContext) => {
			const arg_single = new Argument(["number"]);
			const arg_multi = new Argument(["number", "string"]);

			t.assert.deepStrictEqual(arg_single.get_argument_options(), {});
			t.assert.deepStrictEqual(arg_multi.get_argument_options(), {});
		});

		it("should return {'number': ...} for single number type", (t: TestContext) => {
			const arg_single = new Argument(["number"], undefined, undefined, { number: { literals: [69] } });

			t.assert.deepStrictEqual(
				arg_single.get_argument_options(),
				{ "number": { literals: [69] } } as ArgumentOptions<ArgumentTypes>,
			);
		});

		it("should return {'number': ..., 'string': ...} for number | string type", (t: TestContext) => {
			const arg_multi = new Argument(["number", "string"], undefined, undefined, {
				string: { literals: ["test"] },
				number: { literals: [69] },
			});

			t.assert.deepStrictEqual(
				arg_multi.get_argument_options(),
				{ string: { literals: ["test"] }, number: { literals: [69] } } as ArgumentOptions<ArgumentTypes>,
			);
		});
	});

	describe(".types_to_string()", () => {
		it("should return '*number* from number type argument'", (t: TestContext) => {
			const arg_single = new Argument(["number"]);
			t.assert.deepStrictEqual(arg_single.types_to_string(), "*number*");
		});

		it("should return '*number* | *string* from number | string type argument'", (t: TestContext) => {
			const arg_single = new Argument(["number", "string"]);
			t.assert.deepStrictEqual(arg_single.types_to_string(), "*number* | *string*");
		});
	});
});
