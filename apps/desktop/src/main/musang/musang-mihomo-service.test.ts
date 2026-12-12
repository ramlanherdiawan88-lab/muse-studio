import { describe, expect, it } from "vitest";
import { normalizeMihomoYaml } from "./musang-mihomo-service";

describe("normalizeMihomoYaml", () => {
	it("sets mixed-port 7890 and external-controller 127.0.0.1:9090", () => {
		const input = "port: 7891\nmixed-port: 8888\nexternal-controller: 0.0.0.0:9099\nproxies: []\n";
		const out = normalizeMihomoYaml(input);
		expect(out).toContain("mixed-port: 7890");
		expect(out).toContain("external-controller: 127.0.0.1:9090");
	});

	it("prepends mixed-port and external-controller when missing", () => {
		const out = normalizeMihomoYaml("proxies:\n  - name: US\n");
		expect(out).toContain("mixed-port: 7890");
		expect(out).toContain("external-controller: 127.0.0.1:9090");
	});
});
