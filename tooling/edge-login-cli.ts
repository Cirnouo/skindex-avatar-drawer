import {
  checkHost,
  localProfile,
  reportFailure,
  signIn,
  withProfileLock,
} from "./edge-session.ts";

try {
  checkHost(process.platform, process.env);
  if (!process.stdin.isTTY || process.argv.length !== 2)
    throw Error("Interactive login only");
  const dir = localProfile(process.env.LOCALAPPDATA ?? "");
  console.log(
    "In the dedicated Chrome window, sign in and open the extension dashboard.",
  );
  await withProfileLock(dir, () =>
    signIn(dir, process.env.EDGE_STORE_PUBLISHER ?? ""),
  );
  console.log("SESSION_PREPARED");
} catch (error) {
  reportFailure(error);
}
