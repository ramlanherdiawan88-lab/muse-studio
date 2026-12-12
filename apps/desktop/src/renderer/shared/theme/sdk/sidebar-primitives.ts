import type { SidebarNavItemButton, SidebarNavigationProps } from "@muse-org/theme-ui/sidebar";
import type { ComponentType } from "react";

export type {
	NavIndicatorBounds,
	SidebarNavItem,
} from "@muse-org/theme-sdk/sidebar";
export type { SidebarNavItemButtonProps, SidebarNavigationProps } from "@muse-org/theme-ui/sidebar";
export { SidebarNavItemButton, SidebarNavigation } from "@muse-org/theme-ui/sidebar";

declare module "@muse-org/theme-sdk" {
	interface ThemeComponentRegistry {
		readonly "sidebar.navItem"?: typeof SidebarNavItemButton;
		readonly "sidebar.navigation"?: ComponentType<SidebarNavigationProps>;
	}
}
