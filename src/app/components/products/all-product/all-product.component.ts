import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../../services/api.service';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { PaginationComponent } from '../../../layout/pagination/pagination.component';
import { LazyImgDirective } from '../../../shared/ui/lazy-img';
import {
  allCategories,
  allProducts,
  categoryData,
  productResponse,
  UpdateProductSubCategoryResponse,
} from '../../../types/allproducts.type';

declare const bootstrap: any;

@Component({
  selector: 'app-all-product',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, PaginationComponent, LazyImgDirective],
  templateUrl: './all-product.component.html',
  styleUrl: './all-product.component.scss',
})
export class AllProductComponent implements OnInit {
  selectedImage: string = '';
  Products: allProducts[] = [];
  Categories: allCategories[] = [];
  loading: boolean = true;
  currentPage: number = 1;
  itemsPerPage: number = 10;
  totalPages: number = 0;
  pages: [] = [];
  noproductMessage: string | null = null;
  productMessage: string | null = null;
  totalItems: number = 0;
  productName: string = '';
  category: string = '';
  subCategory: string = '';
  private searchTimeout: any;

  // ------- SubCategory edit modal state -------
  editingProduct: allProducts | null = null;
  editSubCategoryValue: string = '';
  isSavingSubCategory: boolean = false;
  subCategoryModalError: string | null = null;

  constructor(
    private apiService: ApiService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.fetchAllProducts(
      this.currentPage,
      this.itemsPerPage,
      this.productName,
      this.category,
      this.subCategory
    );
    this.fetchAllCategories();
  }

  // دالة لعرض الصورة في الـ modal
  showImage(src: string) {
    this.selectedImage = src;
    this.cdr.detectChanges();
  }

  fetchAllProducts(
    page: number,
    pageSize: number,
    productName: string,
    category: string,
    subCategory: string
  ) {
    this.loading = true;
    this.noproductMessage = null;
    this.apiService
      .getAllProducts(page, pageSize, productName, category, subCategory)
      .subscribe({
        next: (response: productResponse) => {
          console.log('API Response product :', response);
          this.Products = response.data?.items || [];
          this.totalItems = response.data?.totalItems || 0;
          this.totalPages =
            response.data?.totalPages || Math.ceil(this.totalItems / pageSize);
          this.currentPage = response.data?.page || page;
          this.itemsPerPage = response.data?.pageSize || pageSize;
          if (this.Products.length === 0) {
            if (productName) {
              this.noproductMessage = `لا يوجد منتجات تطابق البحث "${productName}"`;
            } else if (category) {
              this.noproductMessage = `لا يوجد منتجات تطابق الفئة "${category}"`;
            } else if (subCategory) {
              this.noproductMessage = `لا يوجد منتجات تطابق الفئة الفرعية "${subCategory}"`;
            } else {
              this.noproductMessage = 'لا يوجد منتجات متاحة';
            }
          }
          this.loading = false;
          this.cdr.detectChanges();
        },
        error: (error) => {
          console.error('خطأ في جلب كل المنتجات :', error);
          this.Products = [];
          this.noproductMessage = error.message || 'حدث خطأ في جلب المنتجات ';
          this.totalItems = 0;
          this.totalPages = 0;
          this.pages = [];
          this.loading = false;
          this.cdr.detectChanges();
        },
      });
  }

  fetchAllCategories() {
    this.loading = true;
    this.noproductMessage = null;
    this.apiService.getAllCategories().subscribe({
      next: (response: categoryData) => {
        this.Categories = response.data || [];
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('خطأ في جلب كل الفئات :', error);
        this.Categories = [];
        this.noproductMessage = error.message || 'حدث خطأ في جلب الفئات ';
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  // البحث بالاسم
  onSearchInputproductName(event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = input.value.trim();

    clearTimeout(this.searchTimeout);
    this.searchTimeout = setTimeout(() => {
      this.productName = value;
      this.currentPage = 1;
      this.fetchAllProducts(
        this.currentPage,
        this.itemsPerPage,
        this.productName,
        this.category,
        this.subCategory
      );
    }, 300);
  }

  onSearchInputcategory(event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = input.value.trim();

    clearTimeout(this.searchTimeout);
    this.searchTimeout = setTimeout(() => {
      this.category = value;
      this.currentPage = 1;
      this.fetchAllProducts(
        this.currentPage,
        this.itemsPerPage,
        this.productName,
        this.category,
        this.subCategory
      );
    }, 300);
  }

  onSearchInputSubCategory(event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = input.value.trim();

    clearTimeout(this.searchTimeout);
    this.searchTimeout = setTimeout(() => {
      this.subCategory = value;
      this.currentPage = 1;
      this.fetchAllProducts(
        this.currentPage,
        this.itemsPerPage,
        this.productName,
        this.category,
        this.subCategory
      );
    }, 300);
  }

  // تغيير الصفحة
  onPageChange(page: number | undefined): void {
    if (typeof page === 'number' && page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
      this.fetchAllProducts(
        this.currentPage,
        this.itemsPerPage,
        this.productName,
        this.category,
        this.subCategory
      );
    }
  }

  deleteProducts(id: number) {
    if (confirm('هل أنت متأكد من حذف هذه المنتج')) {
      this.loading = true;
      this.apiService.deleteProduct(id).subscribe({
        next: () => {
          this.productMessage = 'تم حذف المنتج بنجاح';
          setTimeout(() => {
            this.productMessage = null;
            this.fetchAllProducts(
              this.currentPage,
              this.itemsPerPage,
              this.productName,
              this.category,
              this.subCategory
            );
          }, 2000);
          this.loading = false;
          this.cdr.detectChanges();
        },
        error: (error) => {
          console.error(`خطأ في حذف المنتج ${id}:`, error);
          this.noproductMessage = 'فشل حذف المنتج';
          this.loading = false;
          setTimeout(() => {
            this.noproductMessage = null;
          }, 2000);
          this.cdr.detectChanges();
        },
      });
    }
  }

  // ------- SubCategory edit modal -------

  openSubCategoryModal(product: allProducts): void {
    this.editingProduct = product;
    this.editSubCategoryValue = product.subCategory ?? '';
    this.subCategoryModalError = null;
    this.cdr.detectChanges();

    const modalEl = document.getElementById('subCategoryModal');
    if (modalEl && typeof bootstrap !== 'undefined') {
      const modal =
        bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl);
      modal.show();
    }
  }

  closeSubCategoryModal(): void {
    const modalEl = document.getElementById('subCategoryModal');
    if (modalEl && typeof bootstrap !== 'undefined') {
      const modal = bootstrap.Modal.getInstance(modalEl);
      if (modal) modal.hide();
    }
    this.editingProduct = null;
    this.editSubCategoryValue = '';
    this.subCategoryModalError = null;
    this.isSavingSubCategory = false;
    this.cdr.detectChanges();
  }

  saveSubCategory(): void {
    if (!this.editingProduct) return;

    const value = (this.editSubCategoryValue || '').trim();
    if (!value) {
      this.subCategoryModalError = 'يرجى إدخال الفئة الفرعية';
      this.cdr.detectChanges();
      return;
    }

    this.isSavingSubCategory = true;
    this.subCategoryModalError = null;
    const productId = this.editingProduct.id;

    this.apiService.updateProductSubCategory(productId, value).subscribe({
      next: (response: UpdateProductSubCategoryResponse) => {
        if (response.success) {
          const updated = this.Products.find((p) => p.id === productId);
          if (updated) {
            updated.subCategory = response.data?.subCategory ?? value;
          }
          this.productMessage = 'تم تحديث الفئة الفرعية بنجاح';
          this.isSavingSubCategory = false;
          this.closeSubCategoryModal();
          setTimeout(() => {
            this.productMessage = null;
            this.cdr.detectChanges();
          }, 2000);
        } else {
          this.subCategoryModalError =
            response.message || 'فشل تحديث الفئة الفرعية';
          this.isSavingSubCategory = false;
          this.cdr.detectChanges();
        }
      },
      error: (error: UpdateProductSubCategoryResponse) => {
        this.subCategoryModalError =
          error?.message || 'فشل تحديث الفئة الفرعية';
        this.isSavingSubCategory = false;
        this.cdr.detectChanges();
      },
    });
  }
}
