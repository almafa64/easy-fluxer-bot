import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";
export default defineConfig({
	files: ["**/*.{ts,tsx,mts,cts}"],
	ignores: ["commands/**/*.{ts,tsx,mts,cts,js}"],
	extends: [js.configs.recommended, tseslint.configs.recommended],
	languageOptions: { parserOptions: { projectService: true } },
	rules: {
		"@typescript-eslint/strict-boolean-expressions": ["error", {
			allowString: false,
			allowNumber: false,
		}],
	},
});
