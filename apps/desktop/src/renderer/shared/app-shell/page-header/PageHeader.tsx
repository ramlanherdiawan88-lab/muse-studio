import { useThemeRegion } from "@muse-org/theme-sdk";
import { usePageHeaderModel } from "@muse-org/theme-sdk/app-shell";
import { DefaultPageHeader } from "@muse-org/theme-ui/app-shell/DefaultPageHeader";
import { WindowControls } from "@shared/app-shell/window-controls";
import type { PageHeaderProps } from "./types";

export { DefaultPageHeader } from "@muse-org/theme-ui/app-shell/DefaultPageHeader";

export function PageHeader(props: PageHeaderProps): JSX.Element {
	const model = usePageHeaderModel(props);
	const ThemePageHeader = useThemeRegion("app.pageHeader");
	if (ThemePageHeader) {
		return <ThemePageHeader {...props} model={model} />;
	}
	return <DefaultPageHeader {...props} model={model} windowControls={<WindowControls />} />;
}
