const { execFile } = require("child_process")
const { promisify } = require("util")
const config = require("../../data/siteConfig")

const execFileAsync = promisify(execFile)

const getLanding = async () => {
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
      `${config.BACKEND}/api/homepages/view`,
      "--header",
      "Content-Type: application/json;charset=UTF-8",
      "--header",
      "Accept: application/json",
      "--data",
      JSON.stringify({ org: null, lang: "hu" }),
    ],
    { maxBuffer: 16 * 1024 * 1024 }
  )

  return JSON.parse(stdout)
}

module.exports = async () => {
  const homepage = await getLanding()

  return {
    title: `Freedoc — ${homepage.title}`,
    homeHero: {
      announcement_caption: homepage.announcement_caption,
      announcement_title: homepage.announcement_title,
      announcement_content: homepage.announcement_content,
      buttons: homepage.buttons,
      media: homepage.media,
      description_short_on_left: homepage.description_short_on_left,
      description_long_on_right: homepage.description_long_on_right,
    },
  }
}
