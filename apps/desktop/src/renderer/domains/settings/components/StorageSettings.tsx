import { StorageSettingsView } from "@muse-org/theme-ui/settings";
import { useStorageSettingsModel } from "./useStorageSettingsModel";

export function StorageSettings(): JSX.Element {
	return <StorageSettingsView {...useStorageSettingsModel()} />;
}
