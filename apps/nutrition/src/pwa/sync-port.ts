/** How far the Member's writes have got to the server. */
export interface SyncPort {
  /** Resolves once the server has answered every write made before the call. Stays pending while the device is cut off. */
  waitForPendingWrites(): Promise<void>
}
