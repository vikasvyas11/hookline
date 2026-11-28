// Used only by render-local.mjs: lets webpack resolve TS sources imported with .js extensions (packages/schema).
import { Config } from "@remotion/cli/config";
Config.setEntryPoint("./src/entry.ts");
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
Config.overrideWebpackConfig((c) => ({ ...c, resolve: { ...c.resolve, extensionAlias: { ".js": [".ts", ".tsx", ".js"] } } }));
