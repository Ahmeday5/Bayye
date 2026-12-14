import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../services/api-config';
import { TalabatAdminFreelanceDriversService } from './data-access/talabat-admin-freelance-drivers.service';
import { TalabatAdminService } from './data-access/talabat-admin.service';
import { TalabatClientWalletService } from './data-access/talabat-client-wallet.service';
import { OrderDto } from './data-access/talabat.models';
import { balanceState, settleAllAmount, settlementDelta } from './utils/freelance-finance';
import { canAssignFreelance, canCancelOrder, canUnassignFreelance } from './utils/order-intervention';
import { orderTimeline } from './utils/order-timeline';

describe('Freelance finance — rules', () => {
  it('reads the balance sign: negative = owes the platform, positive = owed', () => {
    expect(balanceState(-120).kind).toBe('owes');
    expect(balanceState(-120).tone).toBe('danger');
    expect(balanceState(-120).label).toBe('عليه 120.00 للمنصة');
    expect(balanceState(45.5).kind).toBe('owed');
    expect(balanceState(45.5).label).toBe('له 45.50');
    expect(balanceState(0).kind).toBe('settled');
    expect(balanceState(-0.001).kind).toBe('settled');
    expect(balanceState(null).kind).toBe('settled');
  });

  it('applies the settlement direction per type', () => {
    expect(settlementDelta('CashReceived', 50)).toBe(50);
    expect(settlementDelta('Payout', 50)).toBe(-50);
    expect(settlementDelta('Adjustment', -20)).toBe(-20);
    expect(settlementDelta('Adjustment', 20)).toBe(20);
  });

  it('suggests the amount that zeroes the balance only for the matching type', () => {
    expect(settleAllAmount('CashReceived', -80.25)).toBe(80.25);
    expect(settleAllAmount('CashReceived', 30)).toBeNull();
    expect(settleAllAmount('Payout', 30)).toBe(30);
    expect(settleAllAmount('Payout', -30)).toBeNull();
    expect(settleAllAmount('Adjustment', -30)).toBeNull();
  });
});

describe('Order intervention — rules', () => {
  const freelance = { id: 3, driverType: 'Freelance' as const, fullName: 'x', phoneNumber: '1' };
  const vendor = { id: 4, driverType: 'Vendor' as const, fullName: 'y', phoneNumber: '2' };

  it('allows cancelling any non-final order', () => {
    expect(canCancelOrder({ status: 'Pending' })).toBeTrue();
    expect(canCancelOrder({ status: 'OutForDelivery' })).toBeTrue();
    expect(canCancelOrder({ status: 'Delivered' })).toBeFalse();
    expect(canCancelOrder({ status: 'Cancelled' })).toBeFalse();
    expect(canCancelOrder({ status: 'Rejected' })).toBeFalse();
  });

  it('assigns a freelance driver only before pickup and never over a vendor driver', () => {
    expect(canAssignFreelance({ status: 'ReadyForPickup', driver: null })).toBeTrue();
    expect(canAssignFreelance({ status: 'Preparing', driver: freelance })).toBeTrue();
    expect(canAssignFreelance({ status: 'Accepted', driver: vendor })).toBeFalse();
    expect(canAssignFreelance({ status: 'OutForDelivery', driver: freelance })).toBeFalse();
    expect(canAssignFreelance({ status: 'Pending', driver: null })).toBeFalse();
  });

  it('unassigns only a freelance driver before pickup', () => {
    expect(canUnassignFreelance({ status: 'ReadyForPickup', driver: freelance })).toBeTrue();
    expect(canUnassignFreelance({ status: 'ReadyForPickup', driver: vendor })).toBeFalse();
    expect(canUnassignFreelance({ status: 'Accepted', driver: null })).toBeFalse();
  });
});

describe('Order timeline', () => {
  const base = { createdAt: '2026-12-01T10:00:00', driver: null, status: 'Preparing' as const };

  it('lists past events chronologically then the remaining steps', () => {
    const t = orderTimeline({ ...base, acceptedAt: '2026-12-01T10:05:00' });
    expect(t.map((e) => e.key)).toEqual(['created', 'accepted', 'ready', 'pickedUp', 'delivered']);
    expect(t[2].at).toBeNull();
  });

  it('adds the assignment step for driver orders', () => {
    const t = orderTimeline({
      ...base,
      status: 'OutForDelivery',
      driver: { id: 1, driverType: 'Freelance', fullName: 'x', phoneNumber: '1' },
      acceptedAt: '2026-12-01T10:05:00',
      assignedAt: '2026-12-01T10:06:00',
      readyAt: '2026-12-01T10:20:00',
      pickedUpAt: '2026-12-01T10:25:00',
    });
    expect(t.map((e) => e.key)).toEqual(['created', 'accepted', 'assigned', 'ready', 'pickedUp', 'delivered']);
  });

  it('shows only what happened for delivered or cancelled orders', () => {
    expect(orderTimeline({ ...base, status: 'Delivered', deliveredAt: '2026-12-01T11:00:00' }).map((e) => e.key)).toEqual([
      'created',
      'delivered',
    ]);
    expect(orderTimeline({ ...base, status: 'Cancelled' }).map((e) => e.key)).toEqual(['created', 'closed']);
  });
});

describe('Freelance / orders / client wallet — API wiring', () => {
  const admin = `${API_BASE_URL}/api/TalabatAdmin`;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('freelance details: reads the { driver, deliveredOrdersCount } wrapper', () => {
    const api = TestBed.inject(TalabatAdminFreelanceDriversService);
    let name = '';
    let delivered = -1;
    api.get(9).subscribe((d) => {
      name = d.driver.fullName;
      delivered = d.deliveredOrdersCount;
    });
    http
      .expectOne(`${admin}/freelanceDrivers/9`)
      .flush({ message: '', data: { driver: { id: 9, fullName: 'سيد', documents: {} }, deliveredOrdersCount: 42 } });
    expect(name).toBe('سيد');
    expect(delivered).toBe(42);
  });

  it('wallet / settlement / ratings hit the right endpoints', () => {
    const api = TestBed.inject(TalabatAdminFreelanceDriversService);
    api.getWallet(9, 2, 10).subscribe();
    let req = http.expectOne((r) => r.url === `${admin}/freelanceDrivers/9/wallet`);
    expect(req.request.params.get('page')).toBe('2');
    req.flush({ message: '', data: { balance: -50, transactions: { items: [], page: 2, pageSize: 10, totalItems: 0, totalPages: 0 } } });

    api.createSettlement(9, { type: 'Adjustment', amount: -20, note: 'تعويض' }).subscribe();
    req = http.expectOne(`${admin}/freelanceDrivers/9/settlements`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ type: 'Adjustment', amount: -20, note: 'تعويض' });
    req.flush({ message: 'ok', data: { balance: -70 } });

    api.getRatings(9, 1, 5).subscribe();
    http.expectOne((r) => r.url === `${admin}/freelanceDrivers/9/ratings`).flush({ message: '', data: [] });
  });

  it('order interventions: assign / unassign / cancel / stuck', () => {
    const api = TestBed.inject(TalabatAdminService);
    api.setOrderFreelanceDriver(5, 9).subscribe();
    let req = http.expectOne(`${admin}/orders/5/freelanceDriver`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ freelanceDriverId: 9 });
    req.flush({ message: 'ok' });

    api.setOrderFreelanceDriver(5, null).subscribe();
    req = http.expectOne(`${admin}/orders/5/freelanceDriver`);
    expect(req.request.body).toEqual({ freelanceDriverId: null });
    req.flush({ message: 'ok' });

    api.cancelOrder(5, 'العميل طلب').subscribe();
    req = http.expectOne(`${admin}/orders/5/cancel`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ reason: 'العميل طلب' });
    req.flush({ message: 'ok' });

    let ids: number[] = [];
    api.getStuckOrders().subscribe((orders) => (ids = orders.map((o) => o.id)));
    const stuck = http.expectOne(`${admin}/orders/stuck`);
    expect(stuck.request.params.keys()).toEqual([]);
    stuck.flush({ message: '', data: [{ id: 1 } as OrderDto, { id: 2 } as OrderDto] });
    expect(ids).toEqual([1, 2]);
  });

  it('client wallet lives on the Order Dashboard API', () => {
    const api = TestBed.inject(TalabatClientWalletService);
    const base = `${API_BASE_URL}/api/Dashboard/talabatClients`;

    api.search('010').subscribe();
    const s = http.expectOne((r) => r.url === `${base}/search`);
    expect(s.request.params.get('query')).toBe('010');
    s.flush({ message: '', data: [] });

    api.adjust(3, { amount: -15, note: 'خصم' }).subscribe();
    const a = http.expectOne(`${base}/3/wallet`);
    expect(a.request.method).toBe('POST');
    expect(a.request.body).toEqual({ amount: -15, note: 'خصم' });
    a.flush({ message: 'ok', data: { id: 3, walletBalance: 85, transaction: null } });
  });
});
