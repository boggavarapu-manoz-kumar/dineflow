import { apiRequest } from '@/lib/api/client';

export interface CategoryRecord {
  id: string;
  tenantId?: string;
  name: string;
  description?: string | null;
  displayOrder: number;
  isActive: boolean;
  iconName?: string | null;
  imageUrl?: string | null;
}

export interface MenuItemSummary {
  id: string;
  categoryId: string;
  categoryName?: string;
  name: string;
  shortDescription?: string | null;
  basePrice: number;
  dietaryClassification: string;
  preparationTimeMinutes?: number | null;
  isActive: boolean;
  isAvailable: boolean;
  displayOrder?: number;
  primaryImageUrl?: string | null;
}

export interface MenuItemDetail {
  id: string;
  tenantId: string;
  categoryId: string;
  categoryName?: string;
  name: string;
  shortDescription?: string | null;
  detailedDescription?: string | null;
  basePrice: number;
  dietaryClassification: string;
  preparationTimeMinutes?: number | null;
  isActive: boolean;
  isAvailable: boolean;
  displayOrder: number;
  images: Array<{
    id: string;
    imageUrl: string;
    fileName?: string;
    fileSizeBytes?: number;
    contentType?: string;
    isPrimary: boolean;
  }>;
  variants: Array<{
    id: string;
    name: string;
    description?: string | null;
    price: number;
    isActive: boolean;
    isAvailable: boolean;
  }>;
  optionGroups: Array<{
    id: string;
    name: string;
    description?: string | null;
    minSelections: number;
    maxSelections: number;
    isRequired: boolean;
    options: Array<{
      id: string;
      name: string;
      additionalPrice: number;
      isAvailable: boolean;
    }>;
  }>;
}

export interface PageResponse<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first?: boolean;
  last?: boolean;
}

export const menuApi = {
  // Categories
  listCategories: (): Promise<CategoryRecord[]> =>
    apiRequest<CategoryRecord[]>('/menu/categories', { authMode: 'staff' }),

  createCategory: (payload: {
    name: string;
    description?: string;
    displayOrder?: number;
    isActive?: boolean;
  }): Promise<CategoryRecord> =>
    apiRequest<CategoryRecord>('/menu/categories', {
      method: 'POST',
      authMode: 'staff',
      body: payload,
    }),

  updateCategory: (
    id: string,
    payload: { name: string; description?: string; displayOrder?: number; isActive?: boolean }
  ): Promise<CategoryRecord> =>
    apiRequest<CategoryRecord>(`/menu/categories/${id}`, {
      method: 'PUT',
      authMode: 'staff',
      body: payload,
    }),

  updateCategoryStatus: (id: string, isActive: boolean): Promise<CategoryRecord> =>
    apiRequest<CategoryRecord>(`/menu/categories/${id}/status`, {
      method: 'PATCH',
      authMode: 'staff',
      body: { isActive },
    }),

  reorderCategories: (orderedCategoryIds: string[]): Promise<CategoryRecord[]> =>
    apiRequest<CategoryRecord[]>('/menu/categories/reorder', {
      method: 'POST',
      authMode: 'staff',
      body: { orderedCategoryIds },
    }),

  deleteCategory: (id: string): Promise<void> =>
    apiRequest<void>(`/menu/categories/${id}`, { method: 'DELETE', authMode: 'staff' }),

  // Items
  listItems: (categoryId?: string, page = 0, size = 15): Promise<PageResponse<MenuItemSummary>> => {
    const params = new URLSearchParams({ page: String(page), size: String(size) });
    if (categoryId) params.set('categoryId', categoryId);
    return apiRequest<PageResponse<MenuItemSummary>>(`/menu/items?${params.toString()}`, {
      authMode: 'staff',
    });
  },

  getItem: (id: string): Promise<MenuItemDetail> =>
    apiRequest<MenuItemDetail>(`/menu/items/${id}`, { authMode: 'staff' }),

  createItem: (payload: {
    categoryId: string;
    name: string;
    shortDescription?: string;
    detailedDescription?: string;
    basePrice: number;
    dietaryClassification: string;
    preparationTimeMinutes?: number;
    isActive: boolean;
    isAvailable: boolean;
    displayOrder?: number;
  }): Promise<MenuItemDetail> =>
    apiRequest<MenuItemDetail>('/menu/items', { method: 'POST', authMode: 'staff', body: payload }),

  updateItem: (
    id: string,
    payload: {
      categoryId: string;
      name: string;
      shortDescription?: string;
      detailedDescription?: string;
      basePrice: number;
      dietaryClassification: string;
      preparationTimeMinutes?: number;
      isActive: boolean;
      isAvailable: boolean;
      displayOrder?: number;
    }
  ): Promise<MenuItemDetail> =>
    apiRequest<MenuItemDetail>(`/menu/items/${id}`, {
      method: 'PUT',
      authMode: 'staff',
      body: payload,
    }),

  deleteItem: (id: string): Promise<void> =>
    apiRequest<void>(`/menu/items/${id}`, { method: 'DELETE', authMode: 'staff' }),

  // Variants
  addVariant: (
    itemId: string,
    payload: { name: string; description?: string; price: number; isActive?: boolean; isAvailable?: boolean }
  ) =>
    apiRequest(`/menu/items/${itemId}/variants`, {
      method: 'POST',
      authMode: 'staff',
      body: payload,
    }),

  deleteVariant: (itemId: string, variantId: string) =>
    apiRequest(`/menu/items/${itemId}/variants/${variantId}`, {
      method: 'DELETE',
      authMode: 'staff',
    }),

  // Option Groups & Options
  createOptionGroup: (payload: {
    name: string;
    description?: string;
    minSelections: number;
    maxSelections: number;
    isRequired: boolean;
    isActive?: boolean;
  }): Promise<{ id: string; name: string }> =>
    apiRequest('/menu/items/option-groups', {
      method: 'POST',
      authMode: 'staff',
      body: payload,
    }),

  addOptionToGroup: (
    groupId: string,
    payload: { name: string; additionalPrice: number; isActive?: boolean; isAvailable?: boolean }
  ) =>
    apiRequest(`/menu/items/option-groups/${groupId}/options`, {
      method: 'POST',
      authMode: 'staff',
      body: payload,
    }),

  linkOptionGroupToItem: (itemId: string, groupId: string) =>
    apiRequest(`/menu/items/${itemId}/option-groups/${groupId}`, {
      method: 'POST',
      authMode: 'staff',
    }),

  // Branch Override
  setBranchOverride: (
    itemId: string,
    branchId: string,
    payload: { priceOverride?: number | null; isAvailable: boolean; isVisible?: boolean }
  ) =>
    apiRequest(`/menu/items/${itemId}/branches/${branchId}`, {
      method: 'PUT',
      authMode: 'staff',
      body: payload,
    }),

  // Image Upload (Multipart)
  uploadItemImage: (itemId: string, file: File, isPrimary = true) => {
    const form = new FormData();
    form.append('file', file);
    return apiRequest(`/menu/items/${itemId}/images?isPrimary=${isPrimary}`, {
      method: 'POST',
      authMode: 'staff',
      body: form,
    });
  },
};
