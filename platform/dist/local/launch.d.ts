import { type EmulatorPort, type EmulatorPorts, type Environment } from "./emulator-config.ts";
import { type ScenarioName } from "./scenarios.ts";
/** The `firebase.json` the launcher hands the emulator suite: Auth and Firestore (and the hub when its port is set), with the platform's rules. */
export declare function emulatorConfig(ports: EmulatorPorts, rulesPath?: string): {
    firestore: {
        rules: string;
    };
    emulators: {
        auth: {
            host: string;
            port: EmulatorPort;
        };
        firestore: {
            host: string;
            port: EmulatorPort;
        };
        hub?: {
            host: string;
            port: EmulatorPort;
        } | undefined;
        ui: {
            enabled: boolean;
        };
    };
};
/** The scenario named by the bin's arguments: `empty` when there are none. */
export declare function parseScenario(args: readonly string[]): ScenarioName;
/**
 * Starts the Auth and Firestore emulators (ports from `env`, see {@link emulatorPorts}) with the
 * platform's rules, seeds the named scenario,
 * and keeps running until the emulators exit or the process is interrupted. The scenario is
 * checked before anything starts, so an unknown name never boots an emulator.
 */
export declare function launchLocal(args: readonly string[], env?: Environment): Promise<void>;
