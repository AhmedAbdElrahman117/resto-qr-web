"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { animateDialogEntrance } from "@/lib/animations";
import { formatNumber } from "@/lib/formatters";
import { AnimatedFeedback } from "@/components/shared/AnimatedFeedback";
import { useAuth } from "@/providers/AuthProvider";
import { useCart } from "@/providers/CartProvider";
import { useI18n } from "@/providers/I18nProvider";
import { deleteUserAccount } from "@/lib/supabase/auth";

export function BaseDialog({
  open,
  onClose,
  id,
  className = "cart-confirmation-dialog",
  labelledBy,
  describedBy,
  children
}: {
  open: boolean;
  onClose: () => void;
  id?: string;
  className?: string;
  labelledBy: string;
  describedBy: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) {
        dialog.showModal();
        animateDialogEntrance(dialog);
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      id={id}
      className={className}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          onClose();
        }
      }}
    >
      {children}
    </dialog>
  );
}

export function AppDialogs() {
  const router = useRouter();
  const { ui, auth, meta } = useI18n();
  const {
    totalCount,
    clearDialogOpen,
    setClearDialogOpen,
    clearCart,
    pendingRemoveItem,
    setPendingRemoveItem,
    removeItem
  } = useCart();
  const {
    loginDialogRequest,
    closeAccountLoginDialog,
    savePendingReviewDraft,
    saveAuthReturnRoute,
    logoutDialogOpen,
    setLogoutDialogOpen,
    logout,
    deleteAccountDialogOpen,
    setDeleteAccountDialogOpen
  } = useAuth();

  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const isFavoritePrompt = loginDialogRequest?.reason === "favorite";

  const handleConfirmAccountLogin = () => {
    const req = loginDialogRequest;
    closeAccountLoginDialog();
    if (req?.pendingReviewDraft) {
      savePendingReviewDraft(req.pendingReviewDraft);
    }
    if (req?.returnRoute) {
      saveAuthReturnRoute(req.returnRoute);
    }
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
    router.push("/login");
  };

  const handleConfirmDeleteAccount = async () => {
    setDeletingAccount(true);
    setDeleteError("");
    try {
      await deleteUserAccount();
      await logout();
      router.push("/");
    } catch {
      setDeleteError(auth.profileDeleteError || "Could not delete your account right now. Please try again.");
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <>
      {/* 1. Clear Cart Dialog */}
      <BaseDialog
        open={clearDialogOpen}
        onClose={() => setClearDialogOpen(false)}
        id="clear-cart-dialog"
        labelledBy="clear-dialog-title"
        describedBy="clear-dialog-message"
      >
        <div className="cart-confirmation-content">
          <div className="cart-confirmation-icon" aria-hidden="true">
            <span className="material-symbols-outlined">delete_sweep</span>
          </div>
          <div>
            <h2 className="cart-confirmation-title" id="clear-dialog-title">
              {ui.clearDialogTitle}
            </h2>
            <p className="cart-confirmation-message" id="clear-dialog-message">
              <span>{ui.clearDialogBefore} </span>
              <span className="cart-confirmation-emphasis">{formatNumber(totalCount, meta.locale)}</span>{" "}
              <span>{typeof ui.itemWord === "function" ? ui.itemWord(totalCount) : "items"} </span>
              <span>{ui.clearDialogAfter}</span>
            </p>
          </div>
          <div className="cart-confirmation-actions">
            <button
              className="cart-confirmation-cancel"
              type="button"
              onClick={() => setClearDialogOpen(false)}
            >
              {ui.cancel}
            </button>
            <button
              className="cart-confirmation-confirm"
              type="button"
              onClick={clearCart}
            >
              {ui.clearCart}
            </button>
          </div>
        </div>
      </BaseDialog>

      {/* 2. Remove Single Cart Item Dialog */}
      <BaseDialog
        open={Boolean(pendingRemoveItem)}
        onClose={() => setPendingRemoveItem(null)}
        id="remove-item-dialog"
        labelledBy="remove-dialog-title"
        describedBy="remove-dialog-message"
      >
        <div className="cart-confirmation-content">
          <div className="cart-confirmation-icon" aria-hidden="true">
            <span className="material-symbols-outlined">delete</span>
          </div>
          <div>
            <h2 className="cart-confirmation-title" id="remove-dialog-title">
              {ui.removeDialogTitle}
            </h2>
            <p className="cart-confirmation-message" id="remove-dialog-message">
              <span>{ui.removeDialogBefore} </span>
              <span className="cart-confirmation-emphasis">{pendingRemoveItem?.name}</span>{" "}
              <span>{ui.removeDialogAfter}</span>
            </p>
          </div>
          <div className="cart-confirmation-actions">
            <button
              className="cart-confirmation-cancel"
              type="button"
              onClick={() => setPendingRemoveItem(null)}
            >
              {ui.cancel}
            </button>
            <button
              className="cart-confirmation-confirm"
              type="button"
              onClick={() => {
                if (pendingRemoveItem) removeItem(pendingRemoveItem.id);
              }}
            >
              {ui.removeItemConfirm}
            </button>
          </div>
        </div>
      </BaseDialog>

      {/* 3. Logout Confirm Dialog */}
      <BaseDialog
        open={logoutDialogOpen}
        onClose={() => setLogoutDialogOpen(false)}
        id="logout-confirm-dialog"
        labelledBy="logout-dialog-title"
        describedBy="logout-dialog-message"
      >
        <div className="cart-confirmation-content">
          <div className="cart-confirmation-icon" aria-hidden="true">
            <span className="material-symbols-outlined">logout</span>
          </div>
          <div>
            <h2 className="cart-confirmation-title" id="logout-dialog-title">
              {ui.logoutDialogTitle || "Log out of your account?"}
            </h2>
            <p className="cart-confirmation-message" id="logout-dialog-message">
              {ui.logoutDialogMessage || "Are you sure you want to log out of your account?"}
            </p>
          </div>
          <div className="cart-confirmation-actions">
            <button
              className="cart-confirmation-cancel"
              type="button"
              onClick={() => setLogoutDialogOpen(false)}
            >
              {ui.cancel || "Cancel"}
            </button>
            <button
              className="cart-confirmation-confirm"
              type="button"
              onClick={() => {
                void logout().then(() => {
                  if (window.location.pathname === "/profile") {
                    router.push("/");
                  }
                });
              }}
            >
              {ui.logoutDialogConfirm || auth.logoutMenuLabel || "Log Out"}
            </button>
          </div>
        </div>
      </BaseDialog>

      {/* 4. Delete Account Confirm Dialog */}
      <BaseDialog
        open={deleteAccountDialogOpen}
        onClose={() => {
          if (!deletingAccount) {
            setDeleteError("");
            setDeleteAccountDialogOpen(false);
          }
        }}
        id="delete-account-dialog"
        labelledBy="delete-account-dialog-title"
        describedBy="delete-account-dialog-message"
      >
        <div className="cart-confirmation-content">
          <div className="cart-confirmation-icon" aria-hidden="true">
            <span className="material-symbols-outlined">delete_forever</span>
          </div>
          <div>
            <h2 className="cart-confirmation-title" id="delete-account-dialog-title">
              {auth.profileDeleteDialogTitle || "Delete your account?"}
            </h2>
            <p className="cart-confirmation-message" id="delete-account-dialog-message">
              {auth.profileDeleteDialogMsg ||
                "This will permanently delete your RestoQR account, saved favorites, and profile data. This action cannot be undone."}
            </p>
            <AnimatedFeedback message={deleteError} tone="error" />
          </div>
          <div className="cart-confirmation-actions">
            <button
              className="cart-confirmation-cancel"
              type="button"
              disabled={deletingAccount}
              onClick={() => {
                setDeleteError("");
                setDeleteAccountDialogOpen(false);
              }}
            >
              {auth.profileDeleteCancelBtn || ui.cancel}
            </button>
            <button
              className="cart-confirmation-confirm"
              type="button"
              disabled={deletingAccount}
              onClick={() => void handleConfirmDeleteAccount()}
            >
              {deletingAccount ? ui.commentDeletingAction || "Deleting…" : auth.profileDeleteBtn || "Delete Account"}
            </button>
          </div>
        </div>
      </BaseDialog>

      {/* 5. Shared Account Login Gate Dialog (Reviews & Favorites) */}
      <BaseDialog
        open={Boolean(loginDialogRequest)}
        onClose={closeAccountLoginDialog}
        id="review-login-dialog"
        className="cart-confirmation-dialog review-login-dialog"
        labelledBy="review-login-dialog-title"
        describedBy="review-login-dialog-message"
      >
        <div className="cart-confirmation-content review-login-content">
          <div className="cart-confirmation-icon review-login-icon" aria-hidden="true">
            <span className="material-symbols-outlined">
              {isFavoritePrompt ? "favorite" : "rate_review"}
            </span>
          </div>
          <div className="review-login-copy">
            <h2 className="cart-confirmation-title" id="review-login-dialog-title">
              {isFavoritePrompt
                ? auth.favoriteLoginTitle || "Login to save your favorites"
                : auth.reviewLoginTitle || "Login to publish your review"}
            </h2>
            <p className="cart-confirmation-message" id="review-login-dialog-message">
              {isFavoritePrompt
                ? auth.favoriteLoginSubtitle ||
                  "Log in to save your favorite restaurants and dishes and enjoy your RestoQR account benefits:"
                : auth.reviewLoginSubtitle ||
                  "Log in to publish your rating and enjoy your RestoQR account benefits:"}
            </p>
            <ul className="review-login-benefits">
              <li className="review-login-benefit">
                <span className="material-symbols-outlined" aria-hidden="true">favorite</span>
                <span>{auth.reviewLoginBenefitFavorites || "Save your favorite restaurants and dishes"}</span>
              </li>
              <li className="review-login-benefit">
                <span className="material-symbols-outlined" aria-hidden="true">star</span>
                <span>{auth.reviewLoginBenefitReviews || "Publish, edit, and manage your ratings & reviews"}</span>
              </li>
              <li className="review-login-benefit">
                <span className="material-symbols-outlined" aria-hidden="true">sync</span>
                <span>{auth.reviewLoginBenefitSync || "Keep your saved items synced across devices"}</span>
              </li>
            </ul>
          </div>
          <div className="review-login-actions">
            <button
              className="review-login-primary-btn"
              id="review-login-confirm"
              type="button"
              onClick={handleConfirmAccountLogin}
            >
              <span className="material-symbols-outlined review-login-btn-icon" aria-hidden="true">login</span>
              <span>{auth.reviewLoginBtn || "Login"}</span>
            </button>
            <button
              className="review-login-later-btn"
              id="review-login-later"
              type="button"
              onClick={closeAccountLoginDialog}
            >
              <span className="material-symbols-outlined" aria-hidden="true">schedule</span>
              <span>{auth.reviewLoginLaterBtn || "Later"}</span>
            </button>
          </div>
        </div>
      </BaseDialog>
    </>
  );
}
