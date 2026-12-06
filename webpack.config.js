const webpack = require("webpack")
const path = require("path")
const { globSync, hasMagic } = require("glob")
const MiniCssExtractPlugin = require("mini-css-extract-plugin")
const Sass = require("sass")

// Code optimizers
const CssMinimizerPlugin = require("css-minimizer-webpack-plugin")
const TerserPlugin = require("terser-webpack-plugin")

const globImporter = (url, previous) => {
  if (!hasMagic(url)) return null

  const files = globSync(path.resolve(path.dirname(previous), url)).sort()
  return { contents: files.map(file => `@import ${JSON.stringify(file)};`).join("\n") }
}

module.exports = {
  mode: process.env.ENV || "development",
  entry: "./src/site.js",
  output: {
    library: "SITE",
    path: path.resolve(__dirname, "_compiled-assets"),
  },
  devtool: "source-map",
  module: {
    rules: [
      {
        test: /\.scss$/,
        use: [
          {
            loader: MiniCssExtractPlugin.loader,
          },
          {
            loader: "css-loader",
            options: {
              url: false,
            },
          },
          {
            loader: "postcss-loader",
          },
          {
            loader: "sass-loader",
            options: {
              implementation: Sass,
              sassOptions: {
                outputStyle: "expanded",
                importer: globImporter,
              },
            },
          },
        ],
      },
    ],
  },

  optimization: {
    minimizer:
      process.env.ENV === "production"
        ? [
            new CssMinimizerPlugin(),
            new TerserPlugin({
              exclude: /[\\/]node_modules[\\/]/,
              extractComments: false,
            }),
          ]
        : [],
  },
  plugins: [
    new webpack.DefinePlugin({
      "process.env.ENV": JSON.stringify(process.env.ENV || "development"),
    }),
    new MiniCssExtractPlugin({
      filename: "[name].css",
    }),
  ],
}
