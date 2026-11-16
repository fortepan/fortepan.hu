import config from "../data/siteConfig"
import { lang, trigger, setPageMeta, photoRes } from "./utils"
import searchAPI from "../api/search"

// creating a context object to store the latest request parameters and results
const photoData = {}

const loadPhotoData = async (params, silent, lockContext) => {
  // saving the last search context
  if (!lockContext) {
    photoData.context = {}

    // copy the params instead of just referencing the params object with direct assignment
    Object.assign(photoData.context, params)

    // remove the reverse order flag to not to mistakenly save in to the cached context
    // (can cause trubles with requests with lockContext)
    delete photoData.context.reverseOrder

    // delete the id flag as it also messes up loading more pics of the context
    delete photoData.context.id
  }

  const resp = await searchAPI.search(params)
  // storing the items so it can be accessed later
  if (!photoData.result) {
    photoData.result = {}
  }

  if (photoData.result.items) {
    if (params && params.reverseOrder) {
      // prepend the earlier page while preserving its result order
      photoData.result.items = resp.items.concat(photoData.result.items)
    } else {
      // add the new results to the end
      photoData.result.items = photoData.result.items.concat(resp.items)
    }
  } else if (resp.items) {
    photoData.result.items = [].concat(resp.items)
  } else {
    photoData.result.items = []
  }

  // storing the latest loaded set as well
  photoData.result.latestItems = resp.items

  // storing the total number
  if (!lockContext && resp.total) {
    photoData.result.total = resp.total
  }

  // storing the aggregated years (photo count per all year in search range) in the results
  // -- only once per search context
  if (!photoData.result.years || !photoData.result.total || (!lockContext && resp.years)) {
    // Load the full context aggregation when the results are narrowed to a photo or year.
    // Otherwise the initial search already includes the aggregation, even if it has one year.
    if (!resp.years || params.id || params.year) {
      const contextParams = {}
      Object.assign(contextParams, params)
      delete contextParams.id
      delete contextParams.year

      const contextResp = await searchAPI.search(contextParams)

      photoData.result.years = contextResp.years
      if (!photoData.result.total || !params.year) {
        photoData.result.total = contextResp.total
      }
    } else {
      photoData.result.years = resp.years
    }
  }

  const result = {
    items: photoData.result.latestItems,
    total: photoData.result.total,
    years: photoData.result.years,
    reverseOrder: params && params.reverseOrder,
  }

  if (!silent) {
    // dispatch an event that new photos have been loaded in the search context
    trigger("photoManager:load", result)
  }
  return result
}

const hasData = () => {
  return photoData.result && photoData.result.items && photoData.result.items.length
}

const getPhotoDataByID = id => {
  let data = null
  if (photoData.result && photoData.result.items && photoData.result.items.length) {
    data = photoData.result.items.find(item => parseInt(item.mid, 10) === parseInt(id, 10))
  }
  return data
}

const getPhotoIndexByID = id => {
  if (photoData.result && photoData.result.items && photoData.result.items.length) {
    return photoData.result.items.findIndex(item => parseInt(item.mid, 10) === parseInt(id, 10))
  }
  return -1
}

const getSelectedPhotoId = () => {
  return photoData.selectedId
}

const getSelectedPhotoData = () => {
  return photoData.selectedItem
}

const getSelectedPhotoIndex = () => {
  return photoData.selectedIndex
}

const selectPhotoById = (id, noMeta) => {
  console.log('selected photo id is->' , id)
  photoData.selectedId = id
  photoData.selectedItem = getPhotoDataByID(id)
  photoData.selectedIndex = getPhotoIndexByID(id)

  const result = { id: photoData.selectedId, data: photoData.selectedItem, index: photoData.selectedIndex }

  // set html page meta for social sharing
  if (noMeta != false) {
    setPageMeta(
      `#${result.data.mid}`,
      `${result.data.description ? `${result.data.description} — ` : ""} (${
        result.data.year
      })`,
      photoRes(480, result.data.photo)
    )    
  }


  trigger("photoManager:photoSelected", result)

  return result
}

const getFirstPhotoData = () => {
  if (photoData.result && photoData.result.items && photoData.result.items.length) {
    return photoData.result.items[0]
  }
  return null
}

const getLastPhotoData = () => {
  if (photoData.result && photoData.result.items && photoData.result.items.length) {
    return photoData.result.items[photoData.result.items.length - 1]
  }
  return null
}

// load more photos without changing the current search context
const loadMorePhotoDataInContext = async (insertBefore = false) => {
  const params = {}
  Object.assign(params, photoData.context)

  if (insertBefore) {
    const firstPhoto = getFirstPhotoData()
    params.offset = Math.max(0, firstPhoto.order - params.size)
    if (params.offset === 0) params.size = firstPhoto.order
    params.reverseOrder = true
  } else {
    params.offset = getLastPhotoData().order + 1
  }

  // remove the id if it was present
  if (params.id > 0) delete params.id

  const lockContext = true

  const result = await loadPhotoData(params, false, lockContext)

  return result
}

const getLastPhotoDataInContext = () => {
  if (hasData()) {
    const lastYear =
      photoData.context && photoData.context.year > 0
        ? photoData.result.years.find(item => parseInt(item.year, 10) === parseInt(photoData.context.year, 10))
        : photoData.result.years[photoData.result.years.length - 1]
    // check if we have the data of the absolute last picture of the current search context
    // look for the photo data of the last year
    const end = photoData.result.items.filter(item => parseInt(item.year, 10) === parseInt(lastYear.year, 10))

    if (end && end.length === lastYear.count) {
      return { id: end[end.length - 1].mid, data: end[end.length - 1] }
    }
  }

  return null
}

const selectNextPhoto = async () => {
  if (photoData.selectedIndex !== -1) {
    // check first if we reached the absolute last picture of the current search context
    // and if it is actually the selected photo
    if (
      getLastPhotoDataInContext() &&
      parseInt(getLastPhotoDataInContext().id, 10) === parseInt(photoData.selectedId, 10)
    ) {
      // if so, return the whole function, no need to go further
      return
    }

    // if no match continue on
    const nextIndex = photoData.selectedIndex + 1

    if (nextIndex < photoData.result.items.length) {
      const data = photoData.result.items[nextIndex]
      selectPhotoById(data.mid)

      // dispatching a new event when the next photo is selected
      trigger("photoManager:nextSelected", {
        id: getSelectedPhotoId(),
        data: getSelectedPhotoData(),
        index: getSelectedPhotoIndex(),
      })
    } else {
      // if there's more photos in the search context that haven't been loaded yet
      // load a new set of max 40 photos, and try selecting the next photo again
      const result = await loadMorePhotoDataInContext()

      if (result.items && result.items.length) {
        // select the first photo in the newly loaded and appended set
        selectPhotoById(result.items[0].mid)

        // dispatching a new event when the next photo is selected
        trigger("photoManager:nextSelected", {
          id: getSelectedPhotoId(),
          data: getSelectedPhotoData(),
          index: getSelectedPhotoIndex(),
        })
      }
    }
  }
}

const getFirstPhotoDataInContext = () => {
  if (hasData()) {
    console.log('contect', photoData.context)
    const firstYear =
      photoData.context && photoData.context.year > 0
        ? photoData.result.years.find(item => parseInt(item.year, 10) === parseInt(photoData.context.year, 10))
        : photoData.result.years[0]

    // check if we have the data of the absolute first picture of the current search context
    // look for the photo data of the first year
    const start = photoData.result.items.filter(item => parseInt(item.year, 10) === parseInt(firstYear.year, 10))

    if (
      (photoData.context && photoData.context.year && start && start.length) ||
      (start && start.length === firstYear.count)
    ) {
      return { id: start[0].mid, data: start[0] }
    }

    return null
  }

  return null
}

const selectPrevPhoto = async () => {
  if (photoData.selectedIndex !== -1) {
    // check first if we reached the absolute last picture of the current search context
    // and if it is actually the selected photo
    if (
      getFirstPhotoDataInContext() &&
      parseInt(getFirstPhotoDataInContext().id, 10) === parseInt(photoData.selectedId, 10)
    ) {
      // if so, return the whole function, no need to go further
      return
    }

    // if no match continue on
    const prevIndex = photoData.selectedIndex - 1

    if (prevIndex >= 0) {
      const data = photoData.result.items[prevIndex]
      // select the proper photo
      selectPhotoById(data.mid)

      // dispatching a new event when the prev photo is selected
      trigger("photoManager:prevSelected", {
        id: getSelectedPhotoId(),
        data: getSelectedPhotoData(),
        index: getSelectedPhotoIndex(),
      })
    } else {
      // if there's more photos in the search context that haven't been loaded yet
      // load a new set of previous max 40 photos, and try selecting the prev photo again
      const insertBefore = true
      const result = await loadMorePhotoDataInContext(insertBefore)

      if (result.items && result.items.length) {
        // select the last photo in the newly loaded and prepended set
        selectPhotoById(result.items[result.items.length - 1].mid)

        // dispatching a new event when the prev photo is selected
        trigger("photoManager:prevSelected", {
          id: getSelectedPhotoId(),
          data: getSelectedPhotoData(),
          index: getSelectedPhotoIndex(),
        })
      }
    }
  }
}

const getNextPhotoId = async () => {
  if (photoData.selectedIndex !== -1) {
    // check first if we reached the absolute last picture of the current search context
    // and if it is actually the selected photo
    if (getLastPhotoDataInContext() && getLastPhotoDataInContext().id.toString() === photoData.selectedId.toString()) {
      // this is the last photo in the context, no next one
      return null
    }

    // if no match continue on
    const nextIndex = photoData.selectedIndex + 1

    if (nextIndex < photoData.result.items.length) {
      return parseInt(photoData.result.items[nextIndex].mid, 10)
    }

    // if there's more photos in the search context that haven't been loaded yet
    // load a new set of max 40 photos, and try selecting the next photo again
    const result = await loadMorePhotoDataInContext()

    // this is changing the current index positition, so we need to fix this
    photoData.selectedIndex = getPhotoIndexByID(photoData.selectedId)

    if (result.items && result.items.length) {
      return parseInt(result.items[0].mid, 10)
    }

    return null
  }

  return null
}

const getPrevPhotoId = async () => {
  if (photoData.selectedIndex !== -1) {
    // check first if we reached the absolute last picture of the current search context
    // and if it is actually the selected photo
    if (
      getFirstPhotoDataInContext() &&
      getFirstPhotoDataInContext().id.toString() === photoData.selectedId.toString()
    ) {
      // this is the first in the context, no previous one
      return null
    }

    // if no match continue on
    const prevIndex = photoData.selectedIndex - 1

    if (prevIndex >= 0) {
      return parseInt(photoData.result.items[prevIndex].mid, 10)
    }

    // if there's more photos in the search context that haven't been loaded yet
    // load a new set of previous max 40 photos, and try selecting the prev photo again
    const insertBefore = true
    const result = await loadMorePhotoDataInContext(insertBefore)

    // this is changing the current index positition, so we need to fix this
    photoData.selectedIndex = getPhotoIndexByID(photoData.selectedId)

    if (result.items && result.items.length) {
      return parseInt(result.items[result.items.length - 1].mid, 10)
    }

    return null
  }

  return null
}

const getTotalPhotoCountInContext = () => {
  return photoData.result.total
}

const getLatestSearchContext = () => {
  // create a copy of the objext to avoid modification elsewhere
  const context = {}
  Object.assign(context, photoData.context)

  return context
}

const clearAllData = () => {
  // if the context of the search has changed destroy all photo data
  delete photoData.context
  delete photoData.result
  delete photoData.selectedId
  delete photoData.selectedItem
  delete photoData.selectedIndex

  trigger("photoManager:allDataCleared")
}

export default {
  loadPhotoData,
  hasData,
  getSelectedPhotoId,
  getSelectedPhotoData,
  getSelectedPhotoIndex,
  selectPhotoById,
  getPhotoDataByID,
  loadMorePhotoDataInContext,
  getLastPhotoDataInContext,
  selectNextPhoto,
  getFirstPhotoDataInContext,
  selectPrevPhoto,
  getFirstPhotoData,
  getLastPhotoData,
  getTotalPhotoCountInContext,
  getLatestSearchContext,
  clearAllData,
  getNextPhotoId,
  getPrevPhotoId,
}
