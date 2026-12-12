import { describe, expect, it } from "vitest";
import { buildSshTunnelArgs, validateSshTunnelConfig } from "./musang-tunnel-service.js";

describe("musang-tunnel-service", () => {
	it("builds safe non-interactive ssh -N -D arguments", () => {
		expect(buildSshTunnelArgs({ target: "root@203.0.113.10", sshPort: 2222, localPort: 1080 })).toEqual([
			"-N",
			"-D",
			"127.0.0.1:1080",
			"-p",
			"2222",
			"-o",
			"ExitOnForwardFailure=yes",
			"-o",
			"ServerAliveInterval=30",
			"-o",
			"BatchMode=yes",
			"root@203.0.113.10",
		]);
	});

	it("rejects invalid ssh targets and out-of-range ports", () => {
		expect(validateSshTunnelConfig({ target: "", localPort: 1080 })).toBeTruthy();
		expect(validateSshTunnelConfig({ target: "-oProxyCommand=evil", localPort: 1080 })).toBeTruthy();
		expect(validateSshTunnelConfig({ target: "user@host", localPort: 80 })).toBeTruthy();
		expect(validateSshTunnelConfig({ target: "user@host", localPort: 1080, sshPort: 22 })).toBeNull();
	});
});
