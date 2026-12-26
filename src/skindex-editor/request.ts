import { PAGE_CONTRACT } from "../shared/constants.ts";
import type { EditorDrawRequest, SaveReminder } from "../shared/types.ts";
import { createAvatarMatrix } from "../skin-conversion/values.ts";

export function createEditorDrawRequest(
  matrix: unknown,
  reminder?: SaveReminder,
):
  | { ok: true; value: EditorDrawRequest }
  | { ok: false; error: "invalid-matrix" } {
  const validated = createAvatarMatrix(matrix);
  if (!validated.ok) return { ok: false, error: "invalid-matrix" };
  return {
    ok: true,
    value: {
      pixels: validated.value
        .flat()
        .map((hex) => [
          Number.parseInt(hex.slice(1, 3), 16),
          Number.parseInt(hex.slice(3, 5), 16),
          Number.parseInt(hex.slice(5, 7), 16),
          Number.parseInt(hex.slice(7, 9), 16),
        ]),
      contract: { ...PAGE_CONTRACT, target: { ...PAGE_CONTRACT.target } },
      ...(reminder && {
        reminder: {
          language: reminder.language,
          save: reminder.save,
          canvas: reminder.canvas,
        },
      }),
    },
  };
}
