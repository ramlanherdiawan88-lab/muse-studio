import type {
	PageHeaderContentProps,
	PageHeaderSidebarTrigger,
	PageHeaderTitle,
	PageHeaderWindowActions,
	WindowControlButton,
	WindowControlsComponentProps,
} from "@muse-org/theme-ui/app-shell";
import type { ComponentType } from "react";

export { usePageHeaderModel, useWindowControlsModel } from "@muse-org/theme-sdk/app-shell";
export type {
	DefaultPageHeaderProps,
	PageHeaderActionGroupProps,
	PageHeaderClassNames,
	PageHeaderContentProps,
	PageHeaderFrameProps,
	PageHeaderModel,
	PageHeaderProps,
	PageHeaderRegionProps,
	PageHeaderSidebarTriggerProps,
	PageHeaderTitleKey,
	PageHeaderTitleProps,
	PageHeaderWindowActionsProps,
	WindowControlButtonProps,
	WindowControlItem,
	WindowControlKind,
	WindowControlsComponentProps,
	WindowControlsModel,
	WindowControlsProps,
} from "@muse-org/theme-ui/app-shell";
export {
	DefaultPageHeader,
	DefaultWindowControls,
	PageHeaderActionGroup,
	PageHeaderContent,
	PageHeaderFrame,
	PageHeaderSidebarTrigger,
	PageHeaderTitle,
	PageHeaderWindowActions,
	WindowControlButton,
} from "@muse-org/theme-ui/app-shell";

declare module "@muse-org/theme-sdk" {
	interface ThemeComponentRegistry {
		readonly "app.pageHeaderContent"?: ComponentType<PageHeaderContentProps>;
		readonly "app.pageHeaderSidebarTrigger"?: typeof PageHeaderSidebarTrigger;
		readonly "app.pageHeaderTitle"?: typeof PageHeaderTitle;
		readonly "app.pageHeaderWindowActions"?: typeof PageHeaderWindowActions;
		readonly "app.windowControls"?: ComponentType<WindowControlsComponentProps>;
		readonly "app.windowControlButton"?: typeof WindowControlButton;
	}
}
