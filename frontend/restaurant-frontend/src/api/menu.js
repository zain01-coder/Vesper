import { api } from './client.js'

export function fetchCategories(signal) {
  return api.getAllPages('/menu/categories/', { signal })
}

export function fetchMenuItems(signal) {
  return api.getAllPages('/menu/items/', { signal })
}

/** Categories and items together, for the Menu page. */
export async function fetchMenu(signal) {
  const [categories, items] = await Promise.all([fetchCategories(signal), fetchMenuItems(signal)])
  return { categories, items }
}

/** The first page of items only, for the Home highlights. */
export async function fetchMenuPreview(signal) {
  const page = await api.get('/menu/items/', { signal })
  return page.results
}
