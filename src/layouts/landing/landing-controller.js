import { Controller } from "stimulus"

import searchAPI from "../../api/search"
import { getLocale, numberWithCommas, photoRes, getOrg } from "../../js/utils"

export default class extends Controller {
  static get targets() {
    return [
      "heroBg", "total", "totalVal", "extraText", "homeText", "imports", "importsSentinel",
    ]
  }

  connect() {
    this.getTotalItemsNumber()
    this.loadBackgroundImage(this.heroBgTarget.dataset.bgPhoto)
    this.getImports()
  }

  getImports() {
    searchAPI.getImports().then(imports => {
      if (!Array.isArray(imports)) return

      this.imports = imports.slice().reverse()
      this.importsLoaded = 0
      this.importsPerLoad = 12

      this.importsObserver = new IntersectionObserver(
        entries => {
          if (entries.some(entry => entry.isIntersecting)) this.loadMoreImports()
        },
        { root: this.element, rootMargin: "300px 0px" }
      )
      this.importsObserver.observe(this.importsSentinelTarget)
    })
  }

  disconnect() {
    if (this.importsObserver) this.importsObserver.disconnect()
  }

  loadMoreImports() {
    const albums = this.imports.slice(this.importsLoaded, this.importsLoaded + this.importsPerLoad)

    albums.forEach(album => {
      const listItem = document.createElement("li")
      listItem.classList.add("list-item")

      const cover = document.createElement("a")
      cover.classList.add("list-item__cover")
      cover.href = `/photos/?album=${encodeURIComponent(album.name)}`
      cover.setAttribute("aria-label", album.name)

      const imageHolder = document.createElement("div")
      imageHolder.classList.add("lazy-image", "list-item__photo")

      const image = document.createElement("img")
      image.src = photoRes(480, album.cover_image.photo)
      image.loading = "lazy"
      imageHolder.appendChild(image)
      cover.appendChild(imageHolder)
      listItem.appendChild(cover)

      const meta = document.createElement("div")
      meta.classList.add("list-item__meta")

      const date = document.createElement("p")
      date.classList.add("text-secondary", "text-small")
      date.textContent = album.date
      meta.appendChild(date)

      const title = document.createElement("h5")
      const titleLink = document.createElement("a")
      titleLink.href = cover.href
      titleLink.textContent = album.name
      title.appendChild(titleLink)
      meta.appendChild(title)
      listItem.appendChild(meta)

      this.importsTarget.appendChild(listItem)
    })

    this.importsLoaded += albums.length
    if (this.importsLoaded >= this.imports.length) {
      this.importsObserver.disconnect()
    } else {
      this.importsObserver.unobserve(this.importsSentinelTarget)
      this.importsObserver.observe(this.importsSentinelTarget)
    }
  }

  /**
   * Load photos randomly to the hero background
   */
  loadBackgroundImage(photo) {
    if (!photo) return

    const img = new Image()
    img.src = photoRes('large', photo)
    const onLoad = () => {
      this.heroBgTarget.style.backgroundImage = `url("${img.src}")`
      this.heroBgTarget.classList.add("is-visible")
    }
    img.addEventListener("load", onLoad.bind(this))

    // const id = bgIds[Math.floor(Math.random() * bgIds.length)]
    // TODO: generate also a 2560 preview and a 1600 preview in the backend


  }

  /**
   * Get the total number of photos and inject the result
   */
  getTotalItemsNumber() {
    searchAPI.getTotal().then(data => {
      let langvar = {
        null: {
          en: "kép összesen",
          hu: "kép összesen",
          pl:  "zdjęć",
          it: "immagini in totale"
        },
      }
      this.totalValTarget.textContent = numberWithCommas(data.total)
      this.extraTextTarget.textContent = langvar[getOrg()][getLocale()]
      if (null != getOrg())
        this.homeTextTarget.textContent = homeT[getLocale()]
      

      this.totalTarget.classList.add("is-visible")
    })
  }
}
