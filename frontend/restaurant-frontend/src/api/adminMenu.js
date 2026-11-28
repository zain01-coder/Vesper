import { api } from './client.js'

export const adminMenu = {
  categories: (signal) => api.getAllPages('/menu/categories/', { signal }),
  items: (signal) => api.getAllPages('/menu/items/', { signal }),
  createItem: (data) => api.post('/menu/items/', data),
  updateItem: (id, data) => api.patch(`/menu/items/${id}/`, data),
  deleteItem: (id) => api.delete(`/menu/items/${id}/`),
  toggle: (id) => api.post(`/menu/items/${id}/toggle-availability/`, {}),
  reorder: (updates) => api.post('/menu/display-order/?type=item', updates),
  uploadImage: (id, file) => {
    const body = new FormData()
    body.append('image', file)
    return api.upload(`/menu/items/${id}/image/`, body)
  },
  removeImage: (id) => api.delete(`/menu/items/${id}/image/`),
  createCategory: (data) => api.post('/menu/categories/', data),
  updateCategory: (id, data) => api.patch(`/menu/categories/${id}/`, data),
  deleteCategory: (id) => api.delete(`/menu/categories/${id}/`),
}
