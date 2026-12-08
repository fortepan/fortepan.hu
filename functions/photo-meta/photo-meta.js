const SITE_ORIGIN = "https://freedoc.csoszogabriella.hu"
const BACKEND_ORIGIN = "https://admin.csoszogabriella.hu"

const escapeHtml = value =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")

const photoRes = photo => {
  const imageRequest = {
    bucket: "freedoc",
    key: photo,
    edits: { resize: { width: 480 } },
  }

  return `https://d375g42en4etse.cloudfront.net/${Buffer.from(JSON.stringify(imageRequest)).toString("base64")}`
}

const getBaseUrl = event => {
  if (process.env.URL) return process.env.URL
  if (process.env.DEPLOY_PRIME_URL) return process.env.DEPLOY_PRIME_URL

  const host = event.headers && (event.headers.host || event.headers.Host)
  return host ? `http${host.startsWith("localhost") ? "" : "s"}://${host}` : SITE_ORIGIN
}

exports.handler = async event => {
  const id = event.queryStringParameters && event.queryStringParameters.id
  if (!id || !/^\d+$/.test(id)) {
    return { statusCode: 400, body: "A photo id is required" }
  }

  try {
    const apiResponse = await fetch(`${BACKEND_ORIGIN}/api/media/search`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json;charset=UTF-8",
      },
      body: JSON.stringify({
        data: {
          size: 1,
          offset: 0,
          query: {
            where: [{ "Media.id": id }],
            matching: [],
            sort: [],
            multi: [],
          },
        },
        org: "freedoc",
        lang: "en",
      }),
    })

    if (!apiResponse.ok) throw new Error(`Media API returned ${apiResponse.status}`)

    const apiData = await apiResponse.json()
    const source = apiData.hits && apiData.hits.hits && apiData.hits.hits[0] && apiData.hits.hits[0].source
    if (!source || !source.photo) throw new Error("Photo not found")

    const baseUrl = getBaseUrl(event).replace(/\/$/, "")
    const templateResponse = await fetch(`${baseUrl}/photos/`)
    if (!templateResponse.ok) throw new Error(`Photo template returned ${templateResponse.status}`)

    const image = photoRes(source.photo)
    const description = Array.isArray(source.description) ? source.description[0] : source.description
    const title = `Freedoc — #${id}`
    const pageDescription = `${description || ""}${source.year ? ` — ${source.year}` : ""}`.trim()
    let html = await templateResponse.text()

    html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(title)}</title>`)
    html = html
      .replace(/(<meta name="description" content=")[^"]*(")/i, `$1${escapeHtml(pageDescription)}$2`)
      .replace(/(<meta property="twitter:image:src" content=")[^"]*(")/i, `$1${image}$2`)
      .replace(/(<meta property="twitter:title" content=")[^"]*(")/i, `$1${escapeHtml(title)}$2`)
      .replace(/(<meta property="twitter:description" content=")[^"]*(")/i, `$1${escapeHtml(pageDescription)}$2`)
      .replace(/(<meta property="og:image" content=")[^"]*(")/i, `$1${image}$2`)
      .replace(/(<meta property="og:title" content=")[^"]*(")/i, `$1${escapeHtml(title)}$2`)
      .replace(/(<meta property="og:description" content=")[^"]*(")/i, `$1${escapeHtml(pageDescription)}$2`)

    return {
      statusCode: 200,
      headers: {
        "Content-Type": "text/html; charset=UTF-8",
        "Cache-Control": "public, max-age=300",
      },
      body: html,
    }
  } catch (error) {
    return {
      statusCode: 502,
      body: error.message,
    }
  }
}
