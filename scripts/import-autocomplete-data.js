const fs = require("fs")
const http = require("http")
const https = require("https")

// Field keys are kept for compatibility with src/api/autosuggest.js, which
// iterates over Object.keys() of the generated file and concatenates the
// matches (deduped). The backend search index is a flat word list per
// locale (no per-field grouping), so every key receives the same word list.
const KEYS = {
  HU: ["cimke_name"],
  EN: ["cimke_name"],
}

const API_BASE = process.env.AUTOCOMPLETE_API_BASE || "https://admin.csoszogabriella.hu"
const ORG = process.env.AUTOCOMPLETE_ORG || ""
const LIMIT = process.env.AUTOCOMPLETE_LIMIT || 20000

const fetchJson = url =>
  new Promise((resolve, reject) => {
    const lib = url.indexOf("https") === 0 ? https : http
    lib
      .get(url, res => {
        let raw = ""
        res.on("data", chunk => {
          raw += chunk
        })
        res.on("end", () => {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            reject(new Error(`GET ${url} -> ${res.statusCode}: ${raw.slice(0, 200)}`))
            return
          }
          try {
            resolve(JSON.parse(raw))
          } catch (err) {
            reject(new Error(`Invalid JSON from ${url}: ${err.message}`))
          }
        })
      })
      .on("error", reject)
  })

// GET /api/search/list?locale=hu&limit=20000[&org=1]
// -> { resp: { locale, org, count, words, source, engine, config } }
// served by the backend SearchController::list() from the `fortepan`
// cache (Redis with file fallback).
const getWords = async lang => {
  const locale = lang.toLowerCase()
  const params = [`locale=${encodeURIComponent(locale)}`, `limit=${encodeURIComponent(LIMIT)}`]
  if (ORG !== "") params.push(`org=${encodeURIComponent(ORG)}`)
  const url = `${API_BASE.replace(/\/$/, "")}/api/search/list?${params.join("&")}`
  const body = await fetchJson(url)
  const payload = body && body.resp ? body.resp : body
  if (!payload || !Array.isArray(payload.words)) {
    throw new Error(`Unexpected response from ${url}: ${JSON.stringify(body).slice(0, 200)}`)
  }
  console.log(`locale=${payload.locale} org=${payload.org} words=${payload.words.length} source=${payload.source} engine=${payload.engine}`)
  return payload.words
}

const saveAutocompleteLangFile = async lang => {
  const words = await getWords(lang)
  const keywords = {}
  KEYS[lang].forEach(key => {
    keywords[key] = words
  })
  await new Promise((resolve, reject) => {
    fs.writeFile(`src/static/autocomplete-${lang.toLowerCase()}.json`, JSON.stringify(keywords), err => {
      if (err) reject(err)
      else resolve()
    })
  })
  console.log(`wrote src/static/autocomplete-${lang.toLowerCase()}.json (${words.length} words x ${KEYS[lang].length} keys)`)
}

const run = async () => {
  const langs = Object.keys(KEYS)
  for (let i = 0; i < langs.length; i += 1) {
    await saveAutocompleteLangFile(langs[i])
  }
}

run().catch(err => {
  console.error(err)
  process.exit(1)
})
