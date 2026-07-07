/**
 * Application domain models.
 *
 * These mirror the public schema created in database/migrations. Once tables
 * are generated into src/types/database.ts you can derive these from the
 * generated Row types; keeping them hand-written for now gives feature code a
 * stable, readable shape to import.
 */
import type { UserRole } from '@/types/auth';

export type AccountStatus = 'active' | 'pending' | 'suspended' | 'blocked';
export type FavoriteKind = 'home' | 'work' | 'family' | 'custom';

export interface Profile {
  id: string;
  role: UserRole;
  phone: string | null;
  email: string | null;
  language: string;
  status: AccountStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  firstName: string | null;
  lastName: string | null;
  avatarUrl: string | null;
  reliabilityScore: number;
  rideCount: number;
  cancellationCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface FavoritePlace {
  id: string;
  customerId: string;
  kind: FavoriteKind;
  label: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  createdAt: string;
  updatedAt: string;
}

/** Draft used when creating a favorite (server fills id/timestamps). */
export interface FavoritePlaceInput {
  kind: FavoriteKind;
  label: string;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
}

export interface Area {
  id: string;
  name: string;
  active: boolean;
}

export interface Route {
  id: string;
  fromAreaId: string;
  toAreaId: string;
  dayPrice: number;
  nightPrice: number;
  active: boolean;
}

/** A route joined with its area names, for display in lists/tables. */
export interface RouteWithAreas extends Route {
  fromAreaName: string;
  toAreaName: string;
}

/** Result of the server-authoritative fare lookup. */
export interface Fare {
  routeId: string;
  price: number;
  night: boolean;
}

export type RideStatus =
  | 'searching'
  | 'accepted'
  | 'arrived'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export type DriverStatus = 'offline' | 'online' | 'busy' | 'break' | 'suspended';
export type DriverApproval = 'pending' | 'approved' | 'rejected';
export type RideActor = 'customer' | 'driver' | 'system';
export type PaymentStatus = 'pending' | 'paid';

export interface Ride {
  id: string;
  customerId: string;
  driverId: string | null;
  fromAreaId: string | null;
  toAreaId: string | null;
  fare: number;
  isNight: boolean;
  status: RideStatus;
  paymentStatus: PaymentStatus;
  pickupLat: number | null;
  pickupLng: number | null;
  destLat: number | null;
  destLng: number | null;
  distanceKm: number | null;
  durationMin: number | null;
  destLabel: string | null;
  passengerCount: number;
  isRoundTrip: boolean;
  roundTripWaitMinutes: number;
  returnDistanceKm: number | null;
  waitingStartedAt: string | null;
  waitingFee: number;
  ownerCommission: number | null;
  driverEarnings: number | null;
  cancelledBy: RideActor | null;
  cancelReason: string | null;
  rating: number | null;
  requestedAt: string;
  acceptedAt: string | null;
  arrivedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
}

/** Admin-editable pricing formula (Tunisian dinar, millime precision). */
export interface PricingConfig {
  baseFare: number;
  perKm: number;
  perMinute: number;
  minFare: number;
  nightMultiplier: number;
}

/** A fare quote derived from distance/time via the server pricing formula. */
export interface FareQuote {
  price: number;
  night: boolean;
}

/** Driver's own full record (never exposed to customers). */
export interface DriverSelf {
  id: string;
  publicId: string | null;
  fullName: string | null;
  vehicleType: string | null;
  vehicleColor: string | null;
  plateNumber: string | null;
  status: DriverStatus;
  approval: DriverApproval;
  ratingAvg: number;
  reliabilityScore: number;
  acceptanceRate: number;
  cancellationRate: number;
  rejectionReason: string | null;
}

/** Privacy-safe driver info a customer may see for their ride. */
export interface PublicDriver {
  publicId: string;
  fullName: string | null;
  plateNumber: string | null;
  avatarUrl: string | null;
  vehicleType: string | null;
  vehicleColor: string | null;
  ratingAvg: number;
  currentLat: number | null;
  currentLng: number | null;
}

/** Admin view of a driver (full record). */
export interface AdminDriver extends DriverSelf {
  nationalId: string | null;
  licenseNumber: string | null;
  vehicleBrand: string | null;
  vehicleModel: string | null;
  email: string | null;
  phoneHint: string | null;
  currentLat: number | null;
  currentLng: number | null;
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  rideId: string | null;
  read: boolean;
  createdAt: string;
}
