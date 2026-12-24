export interface AuthUser {
  id: string;
  fullName: string;
  firstName: string;
  email: string;
  phone: string;
  provider: "email" | "google" | "guest";
  isGuest: boolean;
}

export interface GuestProfile {
  id: string;
  name: string;
}

export interface PendingReviewDraft {
  restaurantId: string;
  rating: number;
  comment: string;
}

export interface AccountProvidersInfo {
  exists: boolean;
  provider: string | null;
  providers: string[];
  hasPassword: boolean;
}

export type LoginDialogReason = "review" | "favorite";

export interface AccountLoginDialogRequest {
  reason: LoginDialogReason;
  pendingReviewDraft?: PendingReviewDraft | null;
  returnRoute?: string;
}

export type VerifyFlowMode = "signup" | "forgot" | "profile";

export interface PendingSignupData {
  username: string;
  phone: string;
  email: string;
  password: string;
}
