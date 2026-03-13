const path = require("path");
const HtmlWebpackPlugin = require("html-webpack-plugin");
const TerserPlugin = require("terser-webpack-plugin");

class SingleFilePlayablePlugin {
  apply(compiler) {
    const { Compilation, sources } = compiler.webpack;

    compiler.hooks.thisCompilation.tap("SingleFilePlayablePlugin", (compilation) => {
      compilation.hooks.processAssets.tap(
        {
          name: "SingleFilePlayablePlugin",
          stage: Compilation.PROCESS_ASSETS_STAGE_SUMMARIZE
        },
        () => {
          const jsFiles = Object.keys(compilation.assets).filter((name) => name.endsWith(".js"));
          const inlineScripts = jsFiles
            .map((fileName) => compilation.assets[fileName]?.source().toString() ?? "")
            .map((source) => source.replace(/<\/script/gi, "<\\/script"))
            .map((source) => `<script>${source}</script>`)
            .join("");

          const html = [
            "<!doctype html>",
            '<html lang="en">',
            "<head>",
            '  <meta charset="UTF-8" />',
            '  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />',
            "  <title>Playable Ads</title>",
            "</head>",
            "<body>",
            '  <div id="app"></div>',
            `  ${inlineScripts}`,
            "</body>",
            "</html>"
          ].join("");

          compilation.emitAsset("index.html", new sources.RawSource(html));

          for (const fileName of Object.keys(compilation.assets)) {
            if (fileName.endsWith(".js") || fileName.endsWith(".LICENSE.txt")) {
              compilation.deleteAsset(fileName);
            }
          }
        }
      );
    });
  }
}

function createHtmlPlugin(title) {
  return new HtmlWebpackPlugin({
    templateContent: `
      <!doctype html>
      <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"
        />
        <title>${title}</title>
      </head>
      <body>
        <div id="app"></div>
      </body>
      </html>
    `
  });
}

module.exports = (_, argv) => {
  const isProd = argv.mode === "production";

  return {
    entry: "./src/index.ts",
    output: {
      filename: isProd ? "bundle.[contenthash].js" : "bundle.js",
      path: path.resolve(__dirname, "dist"),
      clean: true
    },
    resolve: {
      extensions: [".ts", ".js"]
    },
    devServer: {
      static: "./dist",
      port: "auto",
      open: true
    },
    module: {
      rules: [
        {
          test: /\.ts$/,
          use: "ts-loader",
          exclude: /node_modules/
        },
        {
          test: /\.css$/,
          use: ["style-loader", "css-loader"]
        },
        {
          test: /\.(png|jpe?g|gif|webp)$/i,
          type: isProd ? "asset/inline" : "asset/resource"
        }
      ]
    },
    optimization: isProd
      ? {
          minimize: true,
          minimizer: [
            new TerserPlugin({
              extractComments: false
            })
          ]
        }
      : undefined,
    performance: {
      hints: false
    },
    plugins: isProd ? [new SingleFilePlayablePlugin()] : [createHtmlPlugin("Playable Ads Dev")]
  };
};
