import { MuseLivePreviewButton } from "@shared/components/MuseLivePreviewButton";
import { MusangProxyShortcut } from "@shared/components/MusangProxyShortcut";
import { useThemeComponent } from "@muse-org/theme-sdk";
import { useWindowControlsModel } from "@muse-org/theme-sdk/app-shell";
import { DefaultWindowControls } from "@muse-org/theme-ui/app-shell/DefaultWindowControls";
import type { WindowControlsProps } from "./types";

export { DefaultWindowControls } from "@muse-org/theme-ui/app-shell/DefaultWindowControls";

export function WindowControls(props: WindowControlsProps): JSX.Element {
	const model = useWindowControlsModel();
	const ThemeWindowControls = useThemeComponent("app.windowControls", DefaultWindowControls);
	return (
		<div className="flex items-center gap-1">
			<MuseLivePreviewButton />
			<MusangProxyShortcut />
			<ThemeWindowControls {...props} model={model} />
		</div>
	);
}
