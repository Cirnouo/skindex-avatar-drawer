import { screenshots } from "./edge-screenshots.ts";
import { reportFailure } from "./edge-session.ts";

try {
  await screenshots(process.argv.slice(2));
} catch (error) {
  reportFailure(error);
}
