export const elasticRequest = async (data, index = "media") => {
  const r = await fetch(`/api/elastic/${index}/_search`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
  if (!r.ok) throw new Error(r.status)
  return r.json()
}
