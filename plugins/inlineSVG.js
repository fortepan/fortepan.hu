const fs = require("fs")
const path = require("path")

module.exports = () => {
  return {
    parse(tagToken) {
      this.args = tagToken.args
    },
    async render(ctx) {
      const args = Object.fromEntries(
        await Promise.all(
          this.args.split(" ").map(async arg => {
            const [key, value] = arg.split(":")
            return [key, await this.liquid.evalValue(value, ctx)]
          })
        )
      )

      if (path.extname(args.src) !== ".svg") {
        throw new Error("inlineSVG requires a filetype of svg")
      }

      const data = await fs.promises.readFile(path.resolve(process.cwd(), args.src), "utf8")

      // Inject extra attributes.
      let attributes = ""
      Object.keys(args).forEach(arg => {
        if (arg !== "src") attributes += `${arg}="${args[arg]}" `
      })

      return data.replace("<svg", `<svg ${attributes}`)
    },
  }
}
