import { Controller } from "stimulus"
import config from "../../../data/siteConfig"
import { getLocale } from "../../../js/utils"
import { appState } from "../../../js/app"
import photoManager from "../../../js/photo-manager"
import listManager from "../../../js/list-manager"

export default class extends Controller {
  static get targets() {
    return ["content"]
  }

  show() {
    this.element.classList.add("is-visible")
    this.downloadImage()
  }

  hide() {
    this.element.classList.remove("is-visible")
  }

  downloadImage() {
    const data = appState("is-lists") ? listManager.getSelectedPhoto() : photoManager.getSelectedPhotoData()
    const iframe = document.createElement("iframe")

    iframe.width = "100%"
    iframe.height = "310px"
    iframe.style.border = "none"
    iframe.style.overflowX = "hidden"
    iframe.src = `${config.BACKEND}/downloadRequests/add/${data.id}?lang=${getLocale()}`
    this.element.classList.add("is-visible")
    this.contentTarget.appendChild(iframe)
  }
}
