const config = require("../../data/siteConfig")

const imageRes = photo => {
  const imageRequest = {
    bucket: config.PHOTO_BUCKET,
    key: photo.toString(),
    edits: {
      resize: { width: 480 },
    },
  }

  const encoded = Buffer.from(JSON.stringify(imageRequest)).toString("base64")
  return `${config.PHOTO_SOURCE}/${encoded}`
}

const formatDate = date => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date || "")
  return match ? `${match[1]}.${match[2]}.${match[3]}` : ""
}

module.exports = {
  eleventyComputed: {
    title: data => data.album.name,
    description: data => {
      const date = formatDate(data.album.date)
      return date ? `${data.album.name} — ${date}` : data.album.name
    },
    featuredImage: data => data.album.cover_image && imageRes(data.album.cover_image.photo),
  },
}
