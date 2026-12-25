import {
  COMMIT_SCOPES,
  COMMIT_TYPES,
  validateCommit,
} from "./tooling/governance.ts";

export default {
  extends: ["@commitlint/config-conventional"],
  defaultIgnores: false,
  ignores: [],
  plugins: [
    {
      rules: {
        "repository-convention": (parsed: { raw: string }) => {
          const errors = validateCommit(parsed.raw);
          return [errors.length === 0, errors.join("; ")];
        },
      },
    },
  ],
  rules: {
    "repository-convention": [2, "always"],
    "type-enum": [2, "always", [...COMMIT_TYPES]],
    "scope-enum": [2, "always", [...COMMIT_SCOPES]],
    "scope-empty": [2, "never"],
    "type-case": [2, "always", "lower-case"],
    "scope-case": [2, "always", "lower-case"],
    "header-max-length": [2, "always", 100],
    "subject-empty": [2, "never"],
    "subject-full-stop": [2, "never", "."],
    "subject-case": [0],
    "body-leading-blank": [2, "always"],
    "footer-leading-blank": [2, "always"],
    "body-max-line-length": [0],
    "footer-max-line-length": [0],
  },
};
