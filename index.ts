import type { OpenClawPluginApi } from "openclaw/plugin-sdk/plugin-entry";
import { buildChannelConfigSchema } from "openclaw/plugin-sdk/channel-config-schema";
import { LumiiPluginConfigSchema, lumiiPlugin } from "./src/channel.js";

const pluginEntry: {
  id: string;
  name: string;
  description: string;
  configSchema: ReturnType<typeof buildChannelConfigSchema>;
  register: (api: OpenClawPluginApi) => void;
} = {
  id: "openclaw-lumii",
  name: "Lumii",
  description: "Lumii channel plugin with QR auth and proactive delivery",
  configSchema: buildChannelConfigSchema(LumiiPluginConfigSchema),
  register(api: OpenClawPluginApi) {
    api.registerChannel({ plugin: lumiiPlugin });
  },
};

export default pluginEntry;

