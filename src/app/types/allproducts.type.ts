export interface allProducts {
  id: number;
  name: string;
  category: string;
  company: string;
  imageUrl: string;
  subCategory: string | null;
}

export interface productData {
  items: allProducts[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface productResponse {
  message: string;
  data: productData;
}

export interface allCategories {
  name: string;
}

export interface categoryData {
  data: allCategories[];
  message: string;
}

export interface AddProductResponse {
  success: boolean;
  message: string;
  data?: allProducts;
}

export interface UpdatedProductSubCategoryData {
  id: number;
  productname: string;
  category: string;
  company: string;
  imageUrl: string;
  subCategory: string;
}

export interface UpdateProductSubCategoryResponse {
  success: boolean;
  message: string;
  data?: UpdatedProductSubCategoryData;
}
