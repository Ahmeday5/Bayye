import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../services/api-config';
import { TalabatAdminFreelanceDriversService } from './data-access/talabat-admin-freelance-drivers.service';
import {
  driverTypeOf,
  freelanceActionsFor,
  freelanceDocuments,
  isFreelanceDriver,
  needsDocumentsReview,
} from './utils/freelance-driver';

describe('Freelance drivers — rules', () => {
  it('shows only the actions allowed for each status', () => {
    expect(freelanceActionsFor('Pending')).toEqual(['approve', 'reject']);
    expect(freelanceActionsFor('Rejected')).toEqual(['approve']);
    expect(freelanceActionsFor('Approved')).toEqual(['suspend']);
    expect(freelanceActionsFor('Suspended')).toEqual(['reactivate']);
  });

  it('requires reviewing documents before approving Pending / Rejected accounts', () => {
    expect(needsDocumentsReview('Pending')).toBeTrue();
    expect(needsDocumentsReview('Rejected')).toBeTrue();
    expect(needsDocumentsReview('Approved')).toBeFalse();
    expect(needsDocumentsReview('Suspended')).toBeFalse();
  });

  it('treats a missing driverType as a vendor driver', () => {
    expect(driverTypeOf({ driverType: 'Freelance' })).toBe('Freelance');
    expect(driverTypeOf({ driverType: 'Vendor' })).toBe('Vendor');
    expect(driverTypeOf({})).toBe('Vendor');
    expect(isFreelanceDriver(null)).toBeFalse();
    expect(isFreelanceDriver({ driverType: 'Freelance' })).toBeTrue();
  });

  it('lists the 7 documents in order, keeping missing ones as null', () => {
    const docs = freelanceDocuments({
      imageUrl: 'https://x/photo.jpg',
      documents: { nationalIdFrontUrl: 'https://x/id-front.jpg' },
    });
    expect(docs.map((d) => d.label)).toEqual([
      'الصورة الشخصية',
      'صورة المكنة',
      'البطاقة (وش)',
      'البطاقة (ظهر)',
      'رخصة القيادة',
      'رخصة المكنة (وش)',
      'رخصة المكنة (ظهر)',
    ]);
    expect(docs[0].url).toBe('https://x/photo.jpg');
    expect(docs[1].url).toBeNull();
    expect(docs[2].url).toBe('https://x/id-front.jpg');
    expect(freelanceDocuments({ documents: null }).every((d) => d.url === null)).toBeTrue();
  });
});

describe('Freelance drivers — API wiring', () => {
  const base = `${API_BASE_URL}/api/TalabatAdmin/freelanceDrivers`;
  let api: TalabatAdminFreelanceDriversService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(TalabatAdminFreelanceDriversService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('list: sends only the filters that are set and unwraps data', () => {
    let total = -1;
    api.list({ status: 'Pending', isAvailable: null, search: '', page: 2, pageSize: 20 }).subscribe((r) => (total = r.totalItems));
    const req = http.expectOne((r) => r.url === base);
    expect(req.request.params.get('status')).toBe('Pending');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.has('isAvailable')).toBeFalse();
    expect(req.request.params.has('search')).toBeFalse();
    req.flush({ message: '', data: { items: [], page: 2, pageSize: 20, totalItems: 41, totalPages: 3 } });
    expect(total).toBe(41);
  });

  it('approve / reject / suspend / reactivate hit the right endpoints with the right bodies', () => {
    api.approve(7).subscribe();
    let req = http.expectOne(`${base}/7/approve`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toBeNull();
    req.flush({ message: 'ok' });

    api.reject(7, 'البطاقة مش واضحة').subscribe();
    req = http.expectOne(`${base}/7/reject`);
    expect(req.request.body).toEqual({ reason: 'البطاقة مش واضحة' });
    req.flush({ message: 'ok' });

    api.setActive(7, false, 'شكاوى').subscribe();
    req = http.expectOne(`${base}/7/active`);
    expect(req.request.body).toEqual({ isActive: false, reason: 'شكاوى' });
    req.flush({ message: 'ok' });

    api.setActive(7, false, '').subscribe();
    req = http.expectOne(`${base}/7/active`);
    expect(req.request.body).toEqual({ isActive: false, reason: undefined });
    req.flush({ message: 'ok' });

    api.setActive(7, true).subscribe();
    req = http.expectOne(`${base}/7/active`);
    expect(req.request.body).toEqual({ isActive: true });
    req.flush({ message: 'ok' });
  });
});
