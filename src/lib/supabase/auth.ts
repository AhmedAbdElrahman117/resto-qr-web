import type { Session, User } from "@supabase/supabase-js";
import {
  getSupabaseBrowserClient,
  invokeEdgeFunction,
  setActiveAccessToken
} from "@/lib/supabase/client";
import type { AccountProvidersInfo } from "@/types/auth";

// One-time reset tokens issued by verify_otp; kept strictly in memory (never persisted)
const resetTokensByEmail = new Map<string, string>();

export async function getSupabaseSession(): Promise<{ session: Session | null; user: User | null }> {
  const client = getSupabaseBrowserClient();
  const { data, error } = await client.auth.getSession();
  if (error) {
    setActiveAccessToken(null);
    return { session: null, user: null };
  }
  const session = data?.session ?? null;
  setActiveAccessToken(session?.access_token ?? null);
  return { session, user: session?.user ?? null };
}

export async function signUpWithEmailPassword(params: {
  email: string;
  password: string;
  fullName: string;
  phone: string;
}) {
  const client = getSupabaseBrowserClient();
  const email = params.email.trim().toLowerCase();
  const { data, error } = await client.auth.signUp({
    email,
    password: params.password,
    options: {
      data: {
        user_name: params.fullName.trim(),
        full_name: params.fullName.trim(),
        phone: params.phone.trim()
      }
    }
  });
  if (error) throw error;
  const session = data?.session ?? null;
  const user = data?.user ?? session?.user ?? null;
  if (session?.access_token) {
    setActiveAccessToken(session.access_token);
  }
  return { session, user };
}

export async function signInWithEmailPassword(params: { email: string; password: string }) {
  const client = getSupabaseBrowserClient();
  const { data, error } = await client.auth.signInWithPassword({
    email: params.email.trim().toLowerCase(),
    password: params.password
  });
  if (error) throw error;
  const session = data?.session ?? null;
  const user = data?.user ?? session?.user ?? null;
  setActiveAccessToken(session?.access_token ?? null);
  return { session, user };
}

export async function signInWithGoogle(redirectTo?: string) {
  const client = getSupabaseBrowserClient();
  const target =
    redirectTo ||
    (typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}` : undefined);
  const { data, error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: target,
      queryParams: { prompt: "select_account" }
    }
  });
  if (error) throw error;
  return data;
}

export async function signOutSupabase(): Promise<void> {
  setActiveAccessToken(null);
  const client = getSupabaseBrowserClient();
  await client.auth.signOut().catch(() => undefined);
}

export async function checkEmailExists(email: string): Promise<boolean> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  const client = getSupabaseBrowserClient();
  const { data, error } = await client.rpc("check_email_exists", { email_input: normalized });
  if (!error && typeof data === "boolean") {
    return data;
  }
  const edge = await invokeEdgeFunction<{ exists?: boolean }>("is_user_exists", { email: normalized });
  return Boolean(edge?.exists);
}

export async function getAccountProvidersByEmail(email: string): Promise<AccountProvidersInfo | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  try {
    const client = getSupabaseBrowserClient();
    const { data, error } = await client.rpc("get_account_providers", { user_email: normalized });
    if (error || !data || typeof data !== "object") return null;
    const rec = data as Record<string, unknown>;
    const providers = Array.isArray(rec.providers)
      ? rec.providers.map((p) => String(p).toLowerCase())
      : rec.provider
        ? [String(rec.provider).toLowerCase()]
        : [];
    return {
      exists: true,
      provider: rec.provider ? String(rec.provider).toLowerCase() : null,
      providers,
      hasPassword: Boolean(rec.has_password)
    };
  } catch {
    return null;
  }
}

export async function sendOtpEmail(email: string) {
  return invokeEdgeFunction("send_otp", {
    email: email.trim().toLowerCase()
  });
}

export async function verifyOtpCode(email: string, code: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const result = await invokeEdgeFunction<{ data?: { verified?: boolean; reset_token?: string } }>(
    "verify_otp",
    {
      email: normalizedEmail,
      code: code.trim()
    }
  );
  const token = result?.data?.reset_token;
  if (typeof token === "string" && token.length > 0) {
    resetTokensByEmail.set(normalizedEmail, token);
  }
  return result;
}

export async function changePassword(email: string, newPassword: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const resetToken = resetTokensByEmail.get(normalizedEmail) || "";
  try {
    return await invokeEdgeFunction("change_password", {
      email: normalizedEmail,
      new_password: newPassword,
      reset_token: resetToken
    });
  } finally {
    resetTokensByEmail.delete(normalizedEmail);
  }
}

export async function deleteUserAccount() {
  const { session } = await getSupabaseSession();
  if (!session?.access_token) {
    throw new Error("Please log in again before deleting your account.");
  }
  return invokeEdgeFunction("delete_user", {});
}

export interface CustomerRow {
  id: string;
  email: string;
  phone: string;
  user_name: string | null;
  created_at?: string | null;
}

export async function loginCustomer(): Promise<CustomerRow | null> {
  const client = getSupabaseBrowserClient();
  const { data, error } = await client.rpc("login_customer");
  if (error) throw error;
  const rows = Array.isArray(data) ? data : data ? [data] : [];
  return (rows[0] as CustomerRow | undefined) ?? null;
}

export async function signInCustomer(params: {
  id: string;
  userName: string;
  email: string;
  phone: string;
}): Promise<CustomerRow | null> {
  const client = getSupabaseBrowserClient();
  const { data, error } = await client.rpc("sign_in_customer", {
    p_id: params.id,
    p_user_name: params.userName.trim(),
    p_email: params.email.trim().toLowerCase(),
    p_phone: params.phone.trim()
  });
  if (error) throw error;
  const rows = Array.isArray(data) ? data : data ? [data] : [];
  return (rows[0] as CustomerRow | undefined) ?? null;
}
