// Supabase Edge Function: admin-onboard-driver
//
// Creating a driver requires elevating a user's role to `driver`, which the
// anti-escalation trigger only permits for the service role. This function runs
// with the service key but first verifies the *caller* is an admin, so the
// privileged action stays behind proper authorization.
//
// Deploy:  supabase functions deploy admin-onboard-driver
// Secrets: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
//          (provided automatically in the Supabase environment)

import { createClient } from 'jsr:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader) return json({ error: 'missing authorization' }, 401);

    // 1) Verify the caller is an authenticated admin.
    const caller = createClient(url, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await caller.auth.getUser();
    if (userErr || !userData.user) return json({ error: 'invalid session' }, 401);

    const { data: profile } = await caller
      .from('profiles')
      .select('role')
      .eq('id', userData.user.id)
      .single();
    if (!profile || !['admin', 'super_admin'].includes(profile.role)) {
      return json({ error: 'forbidden' }, 403);
    }

    // 2) Parse input.
    const body = await req.json().catch(() => ({}));
    const phone: string = (body.phone ?? '').trim();
    const fullName: string = (body.fullName ?? '').trim();
    const vehicleType: string = (body.vehicleType ?? '').trim();
    if (!phone || !fullName) return json({ error: 'phone and fullName are required' }, 400);

    // 3) Service-role client for privileged writes.
    const admin = createClient(url, serviceKey);

    // Create (or reuse) the auth user for this phone.
    let driverUserId: string | null = null;
    const created = await admin.auth.admin.createUser({ phone, phone_confirm: true });
    if (created.error) {
      // Likely already exists — look them up.
      const list = await admin.auth.admin.listUsers();
      const existing = list.data.users.find((u) => u.phone === phone.replace('+', ''));
      driverUserId = existing?.id ?? null;
      if (!driverUserId) return json({ error: created.error.message }, 400);
    } else {
      driverUserId = created.data.user.id;
    }

    // Elevate role and upsert the driver record.
    await admin.from('profiles').update({ role: 'driver', full_name: fullName }).eq('id', driverUserId);
    const { error: upsertErr } = await admin
      .from('drivers')
      .upsert(
        { id: driverUserId, full_name: fullName, vehicle_type: vehicleType, approval: 'pending' },
        { onConflict: 'id' },
      );
    if (upsertErr) return json({ error: upsertErr.message }, 400);

    return json({ ok: true, driver_id: driverUserId }, 200);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'unexpected error' }, 500);
  }
});

function json(payload: unknown, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}
