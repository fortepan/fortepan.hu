const { execFile } = require("child_process")
const { promisify } = require("util")
const config = require("./siteConfig")

const execFileAsync = promisify(execFile)

module.exports = async () => {
  const { stdout } = await execFileAsync(
    "curl",
    [
      "--fail",
      "--silent",
      "--show-error",
      "--max-time",
      "60",
      "--request",
      "POST",
      `${config.BACKEND}/api/imports`,
      "--header",
      "Content-Type: application/json;charset=UTF-8",
      "--header",
      "Accept: application/json",
      "--data",
      JSON.stringify({ lang: "en" }),
    ],
    { maxBuffer: 16 * 1024 * 1024 }
  )

  const imports = JSON.parse(stdout)
  const seenSlugs = new Set()

  return imports.filter(album => {
    if (!album.slug || seenSlugs.has(album.slug)) return false
    seenSlugs.add(album.slug)
    return true
  })
}
