import { ConnectorsSettingsView } from "./ConnectorsSettingsView";
import { useConnectorsSettingsModel } from "./useConnectorsSettingsModel";

export function ConnectorsSettings(): JSX.Element {
	return <ConnectorsSettingsView model={useConnectorsSettingsModel()} />;
}
