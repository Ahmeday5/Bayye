import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  ViewEncapsulation,
  effect,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import * as L from 'leaflet';
import { hasValidLocation } from '../../utils/talabat-format';

export interface MapPoint {
  id: number | string;
  lat: number;
  lng: number;
  /** نص قصير داخل الدبوس (رقم الفرع مثلًا) */
  marker?: string;
  title?: string;
  subtitle?: string;
  /** نصف قطر التغطية بالكيلومتر */
  radiusKm?: number;
  /** لون الدبوس — افتراضيًا لون البراند */
  variant?: 'primary' | 'accent' | 'success' | 'neutral';
  /** أيقونة Font Awesome داخل الدبوس بدل النص (مثلًا fa-solid fa-motorcycle) */
  icon?: string;
}

const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
const CAIRO: L.LatLngTuple = [30.0444, 31.2357];

/**
 * خريطة Leaflet للعرض فقط.
 * - الـ CSS بتاع Leaflet محمّل من الكومبوننت نفسه (مش معتمد على angular.json)
 * - Canvas renderer للدواير (محمي من أي ستايل global على svg)
 * - zoom بعجلة الماوس بيشتغل بعد الضغط على الخريطة بس (عشان ما يحبسش scroll الصفحة)
 */
@Component({
  selector: 'app-talabat-map',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './talabat-map.component.html',
  styleUrl: './talabat-map.component.scss',
})
export class TalabatMapComponent implements AfterViewInit, OnDestroy {
  readonly points = input<MapPoint[]>([]);
  readonly selectedId = input<MapPoint['id'] | null>(null);
  readonly height = input('400px');
  readonly emptyText = input('لا يوجد موقع لعرضه');
  readonly pointSelect = output<MapPoint['id']>();

  private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('mapEl');
  readonly hasPoints = signal(false);

  private map?: L.Map;
  private readonly layer = L.featureGroup();
  private readonly circles = new Map<MapPoint['id'], L.Circle>();
  private readonly markers = new Map<MapPoint['id'], L.Marker>();
  private resizeObserver?: ResizeObserver;

  constructor() {
    effect(() => {
      const pts = this.points();
      untracked(() => this.render(pts));
    }, { allowSignalWrites: true });
    effect(() => {
      const id = this.selectedId();
      untracked(() => this.highlight(id, true));
    });
  }

  ngAfterViewInit(): void {
    const renderer = L.canvas({ padding: 0.5 });
    this.map = L.map(this.host().nativeElement, {
      center: CAIRO,
      zoom: 11,
      renderer,
      scrollWheelZoom: false,
      zoomControl: false,
      attributionControl: true,
    });
    this.map.attributionControl.setPrefix(false);
    L.control.zoom({ position: 'topleft', zoomInTitle: 'تكبير', zoomOutTitle: 'تصغير' }).addTo(this.map);
    this.addFitControl(this.map);

    L.tileLayer(TILE_URL, { maxZoom: 19, attribution: TILE_ATTRIBUTION }).addTo(this.map);
    this.layer.addTo(this.map);

    this.map.on('click focus', () => this.map?.scrollWheelZoom.enable());
    this.map.on('mouseout blur', () => this.map?.scrollWheelZoom.disable());

    this.render(this.points());
    this.highlight(this.selectedId(), false);

    this.resizeObserver = new ResizeObserver(() => this.map?.invalidateSize());
    this.resizeObserver.observe(this.host().nativeElement);
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.map?.remove();
  }

  fitAll(animate = true): void {
    if (!this.map) return;
    const bounds = this.layer.getBounds();
    if (bounds.isValid()) this.map.fitBounds(bounds, { padding: [32, 32], maxZoom: 15, animate });
  }

  private render(points: MapPoint[]): void {
    if (!this.map) return;
    this.layer.clearLayers();
    this.circles.clear();
    this.markers.clear();

    const valid = points.filter((p) => hasValidLocation(p.lat, p.lng));
    this.hasPoints.set(valid.length > 0);

    for (const p of valid) {
      if (p.radiusKm && p.radiusKm > 0) {
        const circle = L.circle([p.lat, p.lng], {
          radius: p.radiusKm * 1000,
          color: '#2563a8',
          weight: 1.5,
          opacity: 0.6,
          fillColor: '#2563a8',
          fillOpacity: 0.07,
          interactive: false,
        });
        this.circles.set(p.id, circle);
        this.layer.addLayer(circle);
      }

      const marker = L.marker([p.lat, p.lng], {
        icon: this.pinIcon(p, false),
        keyboard: true,
        title: p.title ?? '',
        riseOnHover: true,
      });
      if (p.title) {
        const sub = p.subtitle ? `<div class="tmap-tip__sub">${escapeHtml(p.subtitle)}</div>` : '';
        marker.bindTooltip(`<div class="tmap-tip__title">${escapeHtml(p.title)}</div>${sub}`, {
          direction: 'top',
          offset: [0, -34],
          className: 'tmap-tip',
        });
      }
      marker.on('click', () => this.pointSelect.emit(p.id));
      this.markers.set(p.id, marker);
      this.layer.addLayer(marker);
    }

    this.fitAll(false);
  }

  private highlight(id: MapPoint['id'] | null, fly: boolean): void {
    if (!this.map) return;
    const points = new Map(untracked(this.points).map((p) => [p.id, p]));

    this.markers.forEach((marker, key) => {
      const p = points.get(key);
      if (p) marker.setIcon(this.pinIcon(p, key === id));
      marker.setZIndexOffset(key === id ? 1000 : 0);
    });
    this.circles.forEach((circle, key) => {
      const active = key === id;
      circle.setStyle({
        color: active ? '#f97f00' : '#2563a8',
        fillColor: active ? '#f97f00' : '#2563a8',
        fillOpacity: active ? 0.14 : 0.07,
        weight: active ? 2.5 : 1.5,
        opacity: active ? 0.9 : 0.6,
      });
      if (active) circle.bringToFront();
    });

    if (fly && id !== null) {
      const circle = this.circles.get(id);
      const marker = this.markers.get(id);
      if (circle) this.map.flyToBounds(circle.getBounds(), { padding: [24, 24], duration: 0.6 });
      else if (marker) this.map.flyTo(marker.getLatLng(), 15, { duration: 0.6 });
    }
  }

  private pinIcon(p: MapPoint, active: boolean): L.DivIcon {
    const variant = active ? 'accent' : (p.variant ?? 'primary');
    const label = p.marker
      ? escapeHtml(p.marker)
      : `<i class="${escapeHtml(p.icon ?? 'fa-solid fa-location-dot')}"></i>`;
    return L.divIcon({
      className: 'tmap-pin-wrap',
      html: `<div class="tmap-pin tmap-pin--${variant}"><span>${label}</span></div>`,
      iconSize: [32, 40],
      iconAnchor: [16, 40],
    });
  }

  private addFitControl(map: L.Map): void {
    const FitControl = L.Control.extend({
      onAdd: () => {
        const btn = L.DomUtil.create('button', 'tmap-fit');
        btn.type = 'button';
        btn.title = 'عرض كل المواقع';
        btn.setAttribute('aria-label', 'عرض كل المواقع');
        btn.innerHTML = '<i class="fa-solid fa-expand"></i>';
        L.DomEvent.disableClickPropagation(btn);
        L.DomEvent.on(btn, 'click', () => this.fitAll());
        return btn;
      },
    });
    new FitControl({ position: 'topleft' }).addTo(map);
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
