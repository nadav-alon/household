export type DeploySteps = {
  readonly checkCredential: () => Promise<void> | void;
  readonly runMigrations: () => Promise<void> | void;
  readonly deployRules: () => Promise<void> | void;
  readonly writePlatformMeta: () => Promise<void> | void;
};

/**
 * Orders a platform deploy so a failure never leaves `meta/platform` claiming a version whose
 * rules aren't live: the credential check runs first so bad credentials fail before anything
 * deploys, the unapplied data migrations run next so existing data already satisfies the new rules
 * before they go live, and a failing one stops the deploy there, the rules deploy runs after that, and
 * `meta/platform` is written last — only once the rules it describes are actually live.
 */
export async function runDeploy(steps: DeploySteps): Promise<void> {
  await steps.checkCredential();
  await steps.runMigrations();
  await steps.deployRules();
  await steps.writePlatformMeta();
}
