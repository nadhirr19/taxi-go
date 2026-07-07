/**
 * Mappers between database rows (snake_case) and domain models (camelCase).
 * Keeping this in one place means a schema rename touches exactly one file.
 */
import type {
  AccountStatus,
  AdminDriver,
  AppNotification,
  Customer,
  DriverSelf,
  FavoriteKind,
  FavoritePlace,
  Profile,
  PublicDriver,
  Ride,
} from '@/types/models';
import type { UserRole } from '@/types/auth';
import type { Database } from '@/types/database';

type RideRow = Database['public']['Tables']['rides']['Row'];
type DriverRow = Database['public']['Tables']['drivers']['Row'];
type NotificationRow = Database['public']['Tables']['notifications']['Row'];

interface ProfileRow {
  id: string;
  role: UserRole;
  phone: string | null;
  email: string | null;
  language: string;
  status: AccountStatus;
  created_at: string;
  updated_at: string;
}

interface CustomerRow {
  id: string;
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
  reliability_score: number;
  ride_count: number;
  cancellation_count: number;
  created_at: string;
  updated_at: string;
}

interface FavoriteRow {
  id: string;
  customer_id: string;
  kind: FavoriteKind;
  label: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  created_at: string;
  updated_at: string;
}

export function mapProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    role: row.role,
    phone: row.phone,
    email: row.email,
    language: row.language,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapCustomer(row: CustomerRow): Customer {
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    avatarUrl: row.avatar_url,
    reliabilityScore: row.reliability_score,
    rideCount: row.ride_count,
    cancellationCount: row.cancellation_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapFavorite(row: FavoriteRow): FavoritePlace {
  return {
    id: row.id,
    customerId: row.customer_id,
    kind: row.kind,
    label: row.label,
    address: row.address,
    lat: row.lat,
    lng: row.lng,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapRide(row: RideRow): Ride {
  return {
    id: row.id,
    customerId: row.customer_id,
    driverId: row.driver_id,
    fromAreaId: row.from_area_id,
    toAreaId: row.to_area_id,
    fare: Number(row.fare),
    isNight: row.is_night,
    status: row.status,
    paymentStatus: row.payment_status,
    pickupLat: row.pickup_lat,
    pickupLng: row.pickup_lng,
    destLat: row.dest_lat,
    destLng: row.dest_lng,
    distanceKm: row.distance_km === null ? null : Number(row.distance_km),
    durationMin: row.duration_min === null ? null : Number(row.duration_min),
    destLabel: row.dest_label,
    passengerCount: row.passenger_count ?? 1,
    isRoundTrip: row.is_round_trip ?? false,
    roundTripWaitMinutes: row.round_trip_wait_minutes ?? 0,
    returnDistanceKm: row.return_distance_km ?? null,
    waitingStartedAt: row.waiting_started_at ?? null,
    waitingFee: row.waiting_fee ?? 0,
    ownerCommission: row.owner_commission,
    driverEarnings: row.driver_earnings,
    cancelledBy: row.cancelled_by,
    cancelReason: row.cancel_reason,
    rating: row.rating,
    requestedAt: row.requested_at,
    acceptedAt: row.accepted_at,
    arrivedAt: row.arrived_at,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    cancelledAt: row.cancelled_at,
  };
}

export function mapDriverSelf(row: DriverRow): DriverSelf {
  return {
    id: row.id,
    publicId: row.public_id,
    fullName: row.full_name,
    vehicleType: row.vehicle_type,
    vehicleColor: row.vehicle_color,
    plateNumber: row.plate_number,
    status: row.status,
    approval: row.approval,
    ratingAvg: Number(row.rating_avg),
    reliabilityScore: row.reliability_score,
    acceptanceRate: row.acceptance_rate,
    cancellationRate: row.cancellation_rate,
    rejectionReason: row.rejection_reason,
  };
}

export function mapAdminDriver(row: DriverRow): AdminDriver {
  return {
    ...mapDriverSelf(row),
    nationalId: row.national_id,
    licenseNumber: row.license_number,
    vehicleBrand: row.vehicle_brand,
    vehicleModel: row.vehicle_model,
    email: row.email,
    phoneHint: row.phone_hint,
    currentLat: row.current_lat,
    currentLng: row.current_lng,
  };
}

export function mapPublicDriver(row: {
  public_id: string;
  full_name: string | null;
  plate_number: string | null;
  avatar_url: string | null;
  vehicle_type: string | null;
  vehicle_color: string | null;
  rating_avg: number;
  current_lat: number | null;
  current_lng: number | null;
}): PublicDriver {
  return {
    publicId: row.public_id,
    fullName: row.full_name,
    plateNumber: row.plate_number,
    avatarUrl: row.avatar_url,
    vehicleType: row.vehicle_type,
    vehicleColor: row.vehicle_color,
    ratingAvg: Number(row.rating_avg),
    currentLat: row.current_lat,
    currentLng: row.current_lng,
  };
}

export function mapNotification(row: NotificationRow): AppNotification {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    rideId: row.ride_id,
    read: row.read,
    createdAt: row.created_at,
  };
}
