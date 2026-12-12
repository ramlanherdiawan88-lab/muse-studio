import { useTranslation } from "react-i18next";
import { SettingsPageShellView } from "@muse-org/theme-ui/settings";
import { SettingsAiAssist } from "../ai-assist";
import { ModelsDefaultModelSection } from "./ModelsDefaultModelSection";
import { ModelTransportSettingsSection } from "./ModelTransportSettingsSection";
import { ModelsProvidersSection } from "./ModelsProvidersSection";
import { MusangAccountsSection } from "./MusangAccountsSection";
import { MusangProxyPresetsSection } from "./MusangProxyPresetsSection";
import { PresetProvidersSection } from "./PresetProvidersSection";
import type { ModelTransportSettingsModel } from "./useModelTransportSettingsModel";
import type { ModelsSettingsModel } from "./useModelsSettingsModel";

export function ModelsSettingsView({
	model,
	transport,
}: {
	model: ModelsSettingsModel;
	transport: ModelTransportSettingsModel;
}): JSX.Element {
	const { t } = useTranslation("settings");

	return (
		<SettingsPageShellView
			title={model.config ? t("modelSettings.title") : t("modelsTitle")}
			headerAction={model.config ? <SettingsAiAssist tabId="models" /> : undefined}
			loading={!model.config}
			loadingLabel={t("loading")}
			footer={
				model.config ? (
					<div className="mt-6 text-center text-[11px] text-muted-foreground/60">
						{t("configFilePath")}: ~/.vetta/agent/models.json
					</div>
				) : undefined
			}
		>
			{model.config && (
				<>
					<ModelsDefaultModelSection model={model} />
					<MusangAccountsSection model={model} />
					<MusangProxyPresetsSection />
					<PresetProvidersSection config={model.config} saveConfig={model.saveConfig} />
					<ModelsProvidersSection model={model} />
					<ModelTransportSettingsSection model={transport} />
				</>
			)}
		</SettingsPageShellView>
	);
}
