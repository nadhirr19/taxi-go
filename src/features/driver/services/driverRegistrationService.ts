import { supabase } from '@/services/supabase';
import { authService } from '@/services/authService';

const DOCS_BUCKET = 'driver-documents';

export type DriverDocType =
  | 'profile_photo'
  | 'license'
  | 'national_id'
  | 'vehicle_registration'
  | 'vehicle_photo';

export interface DriverRegistrationInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  licenseNumber: string;
  nationalId: string;
  vehicleType: string;
  vehicleRegistration: string;
  documents: Partial<Record<DriverDocType, File | null>>;
}

export interface DriverRegistrationResult {
  /** True when email confirmation is required and the driver must confirm
   *  before their documents can be uploaded (done on first sign-in). */
  needsEmailConfirmation: boolean;
}

async function uploadDocument(userId: string, docType: DriverDocType, file: File): Promise<void> {
  const ext = file.name.split('.').pop() || 'jpg';
  const path = `${userId}/${docType}-${Date.now()}.${ext}`;
  const { error: uploadError } = await supabase.storage
    .from(DOCS_BUCKET)
    .upload(path, file, { upsert: true });
  if (uploadError) throw uploadError;

  const { error: insertError } = await supabase
    .from('driver_documents')
    .insert({ driver_id: userId, doc_type: docType, storage_path: path });
  if (insertError) throw insertError;
}

/**
 * Full driver registration. Creates the account in `pending` state (via the
 * signup trigger), then — once a session exists — stores the driver's details
 * and uploads their documents to Supabase Storage. The driver still cannot work
 * until an admin approves the application.
 */
export const driverRegistrationService = {
  async register(input: DriverRegistrationInput): Promise<DriverRegistrationResult> {
    await authService.signUpDriver({
      email: input.email,
      password: input.password,
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone,
    });

    // Try to establish a session so we can save details + upload documents.
    try {
      await supabase.auth.signInWithPassword({ email: input.email, password: input.password });
    } catch {
      return { needsEmailConfirmation: true };
    }

    const { data } = await supabase.auth.getUser();
    const userId = data.user?.id;
    if (!userId) return { needsEmailConfirmation: true };

    // Create-or-update the driver's own row. A plain UPDATE silently affects 0
    // rows when the row doesn't exist yet (no error), which previously left the
    // drivers table empty. This RPC upserts the row (approval='pending',
    // status='offline'), so a Taxi application always exists for the admin.
    const { error: registerError } = await supabase.rpc('register_driver_details', {
      p_full_name: `${input.firstName} ${input.lastName}`.trim(),
      p_national_id: input.nationalId,
      p_license_number: input.licenseNumber,
      p_vehicle_type: input.vehicleType,
      p_vehicle_registration: input.vehicleRegistration,
      p_plate_number: null,
    });
    if (registerError) throw registerError;

    for (const [docType, file] of Object.entries(input.documents)) {
      if (file) await uploadDocument(userId, docType as DriverDocType, file);
    }

    return { needsEmailConfirmation: false };
  },
};
