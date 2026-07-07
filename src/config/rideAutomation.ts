/**
 * Tunable thresholds for GPS-driven automatic ride state transitions.
 * Change these in one place to tune the behaviour later.
 */
export const PICKUP_RADIUS_METERS = 30; // accepted → arrived when within this of pickup
export const DESTINATION_RADIUS_METERS = 30; // in_progress → completed when within this of destination
export const START_DISTANCE_METERS = 80; // arrived → in_progress if moved this far from pickup (customer entered)
export const START_SPEED_KMH = 8; // arrived → in_progress if moving faster than this

/** Distance (m) from the destination at which the UI shows "Approaching…". */
export const APPROACHING_DEST_METERS = 200;

/** How often the driver location is pushed to the server (ms). */
export const LOCATION_BROADCAST_MS = 2000;

/** If a transition doesn't take within this window, retry on the next fix (ms). */
export const TRANSITION_RETRY_MS = 6000;
