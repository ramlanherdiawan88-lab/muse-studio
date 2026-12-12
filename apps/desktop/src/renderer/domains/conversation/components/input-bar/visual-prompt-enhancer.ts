const ID_VISUAL_GLOSSARY: ReadonlyArray<readonly [RegExp, string]> = [
	[/\bkucing\b/gi, "cat"],
	[/\banjing\b/gi, "dog"],
	[/\bkota\b/gi, "cityscape"],
	[/\bmalam(\s+hari)?\b/gi, "nighttime"],
	[/\bsiang(\s+hari)?\b/gi, "bright daylight"],
	[/\bsenja|matahari\s+terbenam\b/gi, "golden hour sunset"],
	[/\bhujan\b/gi, "rain-slicked reflections"],
	[/\bhutan\b/gi, "lush forest"],
	[/\bpantai\b/gi, "coastal beach"],
	[/\bgunung\b/gi, "majestic mountain range"],
	[/\blaut\b/gi, "ocean"],
	[/\bfuturistik\b/gi, "futuristic"],
	[/\bminimalis\b/gi, "clean minimalist"],
	[/\bsinematik\b/gi, "cinematic"],
	[/\bgelap\b/gi, "moody dark"],
	[/\bterang\b/gi, "luminous bright"],
	[/\bneon\b/gi, "glowing neon"],
	[/\blogo\b/gi, "vector-grade brand logo"],
	[/\bproduk\b/gi, "studio product"],
	[/\bpotret\b/gi, "editorial portrait"],
];

/**
 * Enhances a short (Indonesian or English) visual prompt into a richer
 * cinematic `/gambar` or `/video` prompt while preserving the active prefix.
 */
export function enhanceVisualPrompt(rawInput: string): string {
	const trimmed = rawInput.trim();
	const prefixMatch = trimmed.match(/^\/(gambar|video|chat)\b\s*/i);
	const rawMode = prefixMatch?.[1]?.toLowerCase();
	const mode: "/gambar" | "/video" = rawMode === "video" ? "/video" : "/gambar";
	const body = trimmed.replace(/^\/(gambar|video|chat)\b\s*/i, "").trim();

	if (!body) {
		return mode === "/video"
			? "/video Smooth cinematic camera pan across a moody neon-lit studio workspace, atmospheric volumetric lighting, 24fps filmic motion"
			: "/gambar Clean futuristic studio emblem, glowing purple and mint rim lighting, crisp geometric composition, ultra-detailed 8k";
	}

	let translated = body;
	for (const [pattern, replacement] of ID_VISUAL_GLOSSARY) {
		translated = translated.replace(pattern, replacement);
	}
	// Clean duplicate whitespace
	translated = translated.replace(/\s+/g, " ").trim();

	if (mode === "/video") {
		return `/video ${translated}, smooth cinematic camera movement, atmospheric volumetric lighting, rich color grading, fluid natural motion`;
	}
	return `/gambar ${translated}, cinematic studio lighting, crisp composition, high-contrast depth, ultra-detailed`;
}
