import type { ConnectorId } from "@preload/api.js";

export function ConnectorBrandIcon({ id }: { readonly id: ConnectorId }): JSX.Element {
	switch (id) {
		case "facebook":
			return (
				<span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
					<svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
						<path d="M13.5 21v-7.8h2.6l.4-3h-3V8.3c0-.9.3-1.5 1.5-1.5h1.6V4.1c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.1H7.6v3h2.6V21h3.3Z" />
					</svg>
				</span>
			);
		case "instagram":
			return (
				<span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
					<svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="1.9" aria-hidden="true">
						<rect x="3.5" y="3.5" width="17" height="17" rx="5" />
						<circle cx="12" cy="12" r="3.8" />
						<circle cx="17.2" cy="6.8" r="1" className="fill-current stroke-none" />
					</svg>
				</span>
			);
		case "youtube":
			return (
				<span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-destructive/15 text-destructive">
					<svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
						<path d="M21.6 7.4a2.8 2.8 0 0 0-2-2C17.9 5 12 5 12 5s-5.9 0-7.6.4a2.8 2.8 0 0 0-2 2A29 29 0 0 0 2 12a29 29 0 0 0 .4 4.6 2.8 2.8 0 0 0 2 2C6.1 19 12 19 12 19s5.9 0 7.6-.4a2.8 2.8 0 0 0 2-2A29 29 0 0 0 22 12a29 29 0 0 0-.4-4.6ZM10 15V9l5.2 3-5.2 3Z" />
					</svg>
				</span>
			);
		case "google-drive":
			return (
				<span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
					<svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="1.8" aria-hidden="true">
						<path d="M9 4h6l6 10.5-3 5.5H6l-3-5.5L9 4Z" strokeLinejoin="round" />
						<path d="M9 4l6 10.5H3M15 4l-6 10.5M6 20l3-5.5h12" strokeLinejoin="round" />
					</svg>
				</span>
			);
		case "canva":
			return (
				<span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
					<svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="2" aria-hidden="true">
						<circle cx="12" cy="12" r="8.5" />
						<path d="M14.8 9.4a3.6 3.6 0 1 0 0 5.2" strokeLinecap="round" />
					</svg>
				</span>
			);
		case "threads":
			return (
				<span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-foreground">
					<svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="1.9" aria-hidden="true">
						<path
							d="M12 20c4.4 0 7.5-2.6 7.5-7.4 0-5.2-3.4-8.6-7.6-8.6-4.5 0-7.9 3.4-7.9 8s3.3 8 7.5 8Zm.3-11.2c2.2 0 3.5 1.3 3.5 3.3 0 2.1-1.3 3.4-3.3 3.4-1.5 0-2.5-.8-2.5-2 0-1.3 1-2.1 2.6-2.1 1.1 0 2 .4 2.7 1"
							strokeLinecap="round"
						/>
					</svg>
				</span>
			);
		case "github":
			return (
				<span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-foreground">
					<svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
						<path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.2-3.4-1.2-.5-1.1-1.1-1.4-1.1-1.4-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.4 1.1 3 .8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5a3.9 3.9 0 0 1 1-2.7 3.6 3.6 0 0 1 .1-2.7s.9-.3 2.8 1a9.6 9.6 0 0 1 5.1 0c1.9-1.3 2.8-1 2.8-1a3.6 3.6 0 0 1 .1 2.7 3.9 3.9 0 0 1 1 2.7c0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9V21c0 .3.2.6.7.5A10 10 0 0 0 12 2Z" />
					</svg>
				</span>
			);
	}
}
