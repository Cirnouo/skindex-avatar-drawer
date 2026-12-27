import { isDeepStrictEqual } from "node:util";
import { object } from "./release-source.ts";

export interface UploadIdentity {
  productId: string;
  releaseId: number;
  tag: string;
  tagSha: string;
  assetId: number;
  sha256: string;
  runId: number;
  runAttempt: number;
  workflowSha: string;
}

export function isOperationId(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(value);
}

// All identity fields come from independently verified release and run data.
function verifyOperation(
  value: unknown,
  expected: UploadIdentity,
  status: "Accepted" | "Succeeded",
) {
  const { operationId } = object(value);
  if (
    !isOperationId(operationId) ||
    !isDeepStrictEqual(value, { ...expected, operationId, status })
  )
    throw new Error("Mismatched Edge upload evidence");
  return operationId;
}

export function verifyUploadReceipt(value: unknown, expected: UploadIdentity) {
  return verifyOperation(value, expected, "Succeeded");
}

export function verifyAcceptedUpload(value: unknown, expected: UploadIdentity) {
  return verifyOperation(value, expected, "Accepted");
}
