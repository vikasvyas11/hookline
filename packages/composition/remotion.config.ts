import { Config } from "@remotion/cli/config";
Config.setEntryPoint("./src/entry.ts");
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
// The shared @hookline/schema package uses NodeNext-style "./x.js" imports of .ts files; teach webpack the same alias vite/tsx already know.
Config.overrideWebpackConfig((c) => ({ ...c, resolve: { ...c.resolve, extensionAlias: { ".js": [".ts", ".tsx", ".js"] } } }));
