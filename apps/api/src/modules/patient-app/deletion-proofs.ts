/** What the device that asks holds: its secret, and the request's id for the audit. */
export interface ProofDevice {
  secret: string | undefined;
  requestId: string;
}
