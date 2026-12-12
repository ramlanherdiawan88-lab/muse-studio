import { SidebarTopBar as ThemeSidebarTopBar } from "@muse-org/theme-ui/sidebar/SidebarTopBar";
import { useTranslation } from "react-i18next";
import { SidebarCommandMenuTrigger } from "./SidebarCommandMenuTrigger";

import { SidebarUpdateButton } from "./update/SidebarUpdateButton";

interface SidebarTopBarProps {
	className?: string;
	classNames?: {
		actions?: string;
		brand?: string;
		collapseButton?: string;
	};
	floating: boolean;
	onCollapse?: () => void;
}

function MuseStudioBrandMark(): JSX.Element {
	return (
		<span
			aria-hidden="true"
			className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-primary/30 bg-primary/15 shadow-[0_0_12px_-2px_color-mix(in_srgb,var(--primary)_45%,transparent)]"
		>
			<svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none">
				<path
					d="M5.5 9.5L4.5 4.5L9.2 7.1C10.1 6.8 11 6.6 12 6.6C13 6.6 13.9 6.8 14.8 7.1L19.5 4.5L18.5 9.5C19.4 10.6 19.9 12 19.9 13.5C19.9 17.4 16.4 20 12 20C7.6 20 4.1 17.4 4.1 13.5C4.1 12 4.6 10.6 5.5 9.5Z"
					stroke="currentColor"
					strokeWidth="1.7"
					strokeLinejoin="round"
					className="text-primary"
				/>
				<circle cx="9.6" cy="13.2" r="1.25" fill="#61ffca" />
				<circle cx="14.4" cy="13.2" r="1.25" fill="#61ffca" />
			</svg>
		</span>
	);
}

/** Desktop adapter: 只做 i18n 文案注入。 */
export function SidebarTopBar({ className, classNames, floating, onCollapse }: SidebarTopBarProps): JSX.Element {
	const { t } = useTranslation("project");

	return (
		<ThemeSidebarTopBar
			className={className}
			classNames={classNames}
			brandIcon={<MuseStudioBrandMark />}
			actions={<><SidebarUpdateButton /><SidebarCommandMenuTrigger /></>}
			floating={floating}
			labels={{
				hide: t("sidebar.hide"),
			}}
			onCollapse={onCollapse}
		/>
	);
}
