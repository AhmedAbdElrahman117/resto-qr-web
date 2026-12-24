"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useI18n } from "@/providers/I18nProvider";
import { useAuth } from "@/providers/AuthProvider";
import {
  deleteRestaurantComment,
  fetchRestaurantCommentsPage,
  submitRestaurantComment,
  updateRestaurantComment
} from "@/lib/supabase/menu";
import { reportError, RestoQRFetchError } from "@/lib/error-reporter";
import { formatNumber, formatRating, getUserInitials } from "@/lib/formatters";
import { BaseDialog } from "@/components/dialogs/AppDialogs";
import { Pagination } from "@/components/shared/Pagination";
import type { RestaurantComment } from "@/types/domain";

interface ReviewsSectionProps {
  restaurantId: string;
  initialComments: RestaurantComment[];
  initialTotal: number;
  rating: number | null;
  ratingCount: number;
  onRatingUpdated: () => Promise<void>;
}

export function ReviewsSection({
  restaurantId,
  initialComments,
  initialTotal,
  rating,
  ratingCount,
  onRatingUpdated
}: ReviewsSectionProps) {
  const { ui, meta, language } = useI18n();
  const {
    user,
    openAccountLoginDialog,
    getPendingReviewDraft,
    clearPendingReviewDraft
  } = useAuth();

  const [comments, setComments] = useState<RestaurantComment[]>(initialComments);
  const [totalCount, setTotalCount] = useState(initialTotal);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(Math.max(1, Math.ceil(initialTotal / 20)));
  const [loadingPage, setLoadingPage] = useState(false);

  // Composer state
  const [selectedRating, setSelectedRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [commentText, setCommentText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; type: "error" | "success" } | null>(null);

  // Owner edit/delete state
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRating, setEditRating] = useState(5);
  const [editText, setEditText] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [pendingDeleteComment, setPendingDeleteComment] = useState<RestaurantComment | null>(null);
  const [deletingComment, setDeletingComment] = useState(false);

  useEffect(() => {
    setComments(initialComments);
    setTotalCount(initialTotal);
    setTotalPages(Math.max(1, Math.ceil(initialTotal / 20)));
    setCurrentPage(1);
  }, [initialComments, initialTotal, restaurantId]);

  // Restore any saved review draft after logging in
  useEffect(() => {
    const draft = getPendingReviewDraft(restaurantId);
    if (draft) {
      setSelectedRating(draft.rating || 0);
      setCommentText(draft.comment || "");
    }
  }, [getPendingReviewDraft, restaurantId]);

  const loadCommentsPage = useCallback(
    async (page: number, forceRefresh = false) => {
      setLoadingPage(true);
      try {
        const res = await fetchRestaurantCommentsPage({
          restaurantId,
          page,
          pageSize: 20,
          guestId: user?.isGuest ? user.id : null,
          forceRefresh
        });
        setComments(res.items);
        setTotalCount(res.totalCount);
        setTotalPages(res.totalPages);
        setCurrentPage(res.page);
      } catch (err) {
        reportError(err, { feature: "menu-comments-load", restaurantId, language });
      } finally {
        setLoadingPage(false);
      }
    },
    [language, restaurantId, user]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || user.isGuest) {
      openAccountLoginDialog({
        reason: "review",
        pendingReviewDraft: {
          restaurantId,
          rating: selectedRating,
          comment: commentText
        },
        returnRoute: `/menu/${encodeURIComponent(restaurantId)}`
      });
      return;
    }

    if (selectedRating < 1 || selectedRating > 5) {
      setFeedback({ text: ui.reviewsValidationBody || "Please select a star rating.", type: "error" });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      await submitRestaurantComment({
        restaurantId,
        userName: user.fullName || user.firstName,
        userPhone: user.phone || null,
        guestId: user.id,
        rating: selectedRating,
        comment: commentText.trim()
      });
      clearPendingReviewDraft();
      setSelectedRating(0);
      setCommentText("");
      setFeedback({ text: ui.reviewsSubmitSuccess || "Review posted!", type: "success" });
      await Promise.all([loadCommentsPage(1, true), onRatingUpdated()]);
    } catch (err) {
      reportError(err, { feature: "menu-comments-submit", restaurantId, language });
      const msg =
        err instanceof RestoQRFetchError
          ? err.userMessage
          : ui.commentSubmitErrorGeneric || "Could not post your review right now.";
      setFeedback({ text: msg, type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (commentId: string) => {
    setSavingEdit(true);
    try {
      await updateRestaurantComment({
        commentId,
        restaurantId,
        guestId: user?.isGuest ? user.id : null,
        rating: editRating,
        comment: editText
      });
      setEditingId(null);
      await Promise.all([loadCommentsPage(currentPage, true), onRatingUpdated()]);
    } catch (err) {
      reportError(err, { feature: "menu-comments-update", restaurantId, language });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteComment) return;
    setDeletingComment(true);
    try {
      await deleteRestaurantComment({
        commentId: pendingDeleteComment.id,
        restaurantId,
        guestId: user?.isGuest ? user.id : null
      });
      setPendingDeleteComment(null);
      await Promise.all([loadCommentsPage(1, true), onRatingUpdated()]);
    } catch (err) {
      reportError(err, { feature: "menu-comments-delete", restaurantId, language });
    } finally {
      setDeletingComment(false);
    }
  };

  const formatCommentDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(meta.locale, {
        year: "numeric",
        month: "short",
        day: "numeric"
      }).format(new Date(iso));
    } catch {
      return "";
    }
  };

  const displayAvg = rating !== null ? formatRating(rating, meta.locale) : formatRating(0, meta.locale);
  const roundedStars = Math.round(rating ?? 0);

  return (
    <section className="menu-reviews-section" id="menu-reviews-section" aria-labelledby="menu-reviews-title">
      <div className="menu-reviews-header">
        <div>
          <h2 className="menu-reviews-title" id="menu-reviews-title">
            {ui.reviewsSectionTitle || "Ratings & Reviews"}
          </h2>
          <p className="menu-reviews-subtitle" id="menu-reviews-subtitle">
            {ui.reviewsSectionSubtitle || "See what diners are saying about this spot."}
          </p>
        </div>
        <div className="menu-reviews-summary" id="menu-reviews-summary">
          <span className="menu-reviews-avg" id="menu-reviews-avg">{displayAvg}</span>
          <div className="menu-reviews-summary-meta">
            <div className="menu-reviews-summary-stars" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((star) => (
                <span
                  key={star}
                  className={`material-symbols-outlined${star <= roundedStars ? " is-filled" : ""}`}
                >
                  star
                </span>
              ))}
            </div>
            <span className="menu-reviews-total">
              {typeof ui.ratingsCount === "function"
                ? ui.ratingsCount(formatNumber(ratingCount, meta.locale))
                : `(${ratingCount} ratings)`}
            </span>
          </div>
        </div>
      </div>

      <form className="menu-review-form" id="menu-review-form" noValidate onSubmit={(e) => void handleSubmit(e)}>
        <h3 className="menu-review-form-title">{ui.reviewsFormTitle || "Leave a Review"}</h3>

        <div className="menu-review-field menu-review-rating-field">
          <span>{ui.reviewsRatingLabel || "Your Rating"}</span>
          <div
            className="star-rating-input"
            id="menu-review-stars"
            role="radiogroup"
            aria-required="true"
            onMouseLeave={() => setHoverRating(0)}
          >
            {[1, 2, 3, 4, 5].map((star) => {
              const activeVal = hoverRating || selectedRating;
              return (
                <button
                  key={star}
                  type="button"
                  role="radio"
                  aria-checked={selectedRating === star}
                  aria-label={`${star} ${star === 1 ? "star" : "stars"}`}
                  className={`star-rating-btn${star <= activeVal ? " is-active" : ""}`}
                  onMouseEnter={() => setHoverRating(star)}
                  onClick={() => setSelectedRating(star)}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">star</span>
                </button>
              );
            })}
          </div>
        </div>

        <label className="menu-review-field">
          <span>{ui.reviewsCommentLabel || "Your Comment (Optional)"}</span>
          <textarea
            id="menu-review-comment"
            rows={3}
            maxLength={500}
            dir="auto"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder={ui.reviewsCommentPlaceholder || "Share what you liked about the food or service..."}
          />
        </label>

        <div className="menu-review-form-footer">
          {feedback && (
            <p
              className={`menu-review-form-feedback ${feedback.type === "error" ? "is-error" : "is-success"}`}
              role="status"
              aria-live="polite"
            >
              {feedback.text}
            </p>
          )}
          <button className="menu-review-submit" id="menu-review-submit" type="submit" disabled={submitting}>
            <span className="material-symbols-outlined menu-review-submit-icon" aria-hidden="true">send</span>
            <span>{submitting ? ui.reviewsSubmitting || "Posting…" : ui.reviewsSubmitLabel || "Post Review"}</span>
          </button>
        </div>
      </form>

      <div className="menu-comments-list" id="menu-comments-list" aria-live="polite">
        {loadingPage &&
          Array.from({ length: 3 }).map((_, idx) => (
            <article key={idx} className="comment-card comment-card-shimmer" aria-hidden="true">
              <div className="comment-card-header">
                <div className="comment-avatar shimmer-block" />
                <div className="comment-meta">
                  <div className="shimmer-block shimmer-line shimmer-line-comment-author" />
                  <div className="shimmer-block shimmer-line shimmer-line-comment-date" />
                </div>
              </div>
              <div className="shimmer-block shimmer-line shimmer-line-comment-body" />
            </article>
          ))}

        {!loadingPage && comments.length === 0 && (
          <div className="menu-comments-empty">
            <p>{ui.reviewsEmpty || "No reviews yet. Be the first to rate this restaurant!"}</p>
          </div>
        )}

        {!loadingPage &&
          comments.map((c) => {
            const isEditing = editingId === c.id;
            return (
              <article key={c.id} className={`comment-card${c.isOwner ? " is-own-comment" : ""}`}>
                <div className="comment-card-header">
                  <div className="comment-author-wrap">
                    <div className="comment-avatar" aria-hidden="true">
                      {getUserInitials(c.userName)}
                    </div>
                    <div className="comment-meta">
                      <span className="comment-author" dir="auto">{c.userName}</span>
                      <span className="comment-date">{formatCommentDate(c.createdAt)}</span>
                    </div>
                  </div>

                  <div className="comment-card-right">
                    {c.rating !== null && (
                      <div className="comment-stars" aria-label={`${c.rating} out of 5 stars`}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <span
                            key={star}
                            className={`material-symbols-outlined${star <= (c.rating ?? 0) ? " is-filled" : ""}`}
                            aria-hidden="true"
                          >
                            star
                          </span>
                        ))}
                      </div>
                    )}

                    {c.isOwner && !isEditing && (
                      <div className="comment-actions-wrap">
                        <button
                          type="button"
                          className="comment-menu-trigger"
                          aria-label="Review actions"
                          aria-expanded={openMenuId === c.id}
                          onClick={() => setOpenMenuId((prev) => (prev === c.id ? null : c.id))}
                        >
                          <span className="material-symbols-outlined" aria-hidden="true">more_vert</span>
                        </button>
                        {openMenuId === c.id && (
                          <div className="comment-actions-menu" role="menu">
                            <button
                              type="button"
                              role="menuitem"
                              className="comment-actions-item"
                              onClick={() => {
                                setOpenMenuId(null);
                                setEditingId(c.id);
                                setEditRating(c.rating ?? 5);
                                setEditText(c.comment || "");
                              }}
                            >
                              <span className="material-symbols-outlined" aria-hidden="true">edit</span>
                              <span>{ui.editReview || "Edit"}</span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              className="comment-actions-item is-danger"
                              onClick={() => {
                                setOpenMenuId(null);
                                setPendingDeleteComment(c);
                              }}
                            >
                              <span className="material-symbols-outlined" aria-hidden="true">delete</span>
                              <span>{ui.deleteReview || "Delete"}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {isEditing ? (
                  <div className="comment-edit-form">
                    <div className="star-rating-input">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          className={`star-rating-btn${star <= editRating ? " is-active" : ""}`}
                          onClick={() => setEditRating(star)}
                        >
                          <span className="material-symbols-outlined" aria-hidden="true">star</span>
                        </button>
                      ))}
                    </div>
                    <textarea
                      className="comment-edit-textarea"
                      rows={3}
                      maxLength={500}
                      dir="auto"
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                    />
                    <div className="comment-edit-actions">
                      <button
                        type="button"
                        className="comment-edit-cancel"
                        disabled={savingEdit}
                        onClick={() => setEditingId(null)}
                      >
                        {ui.cancel || "Cancel"}
                      </button>
                      <button
                        type="button"
                        className="comment-edit-save"
                        disabled={savingEdit}
                        onClick={() => void handleSaveEdit(c.id)}
                      >
                        {savingEdit ? ui.saving || "Saving…" : ui.saveChanges || "Save"}
                      </button>
                    </div>
                  </div>
                ) : (
                  c.comment && (
                    <p className="comment-body" dir="auto">
                      {c.comment}
                    </p>
                  )
                )}
              </article>
            );
          })}
      </div>

      {totalCount > 20 && (
        <Pagination
          page={currentPage}
          totalPages={totalPages}
          ariaLabel="Reviews pagination"
          className="directory-pagination menu-comments-pagination"
          onPageChange={(next) => void loadCommentsPage(next, false)}
        />
      )}

      <BaseDialog
        open={Boolean(pendingDeleteComment)}
        onClose={() => {
          if (!deletingComment) setPendingDeleteComment(null);
        }}
        id="delete-comment-dialog"
        labelledBy="delete-comment-dialog-title"
        describedBy="delete-comment-dialog-message"
      >
        <div className="cart-confirmation-content">
          <div className="cart-confirmation-icon" aria-hidden="true">
            <span className="material-symbols-outlined">delete</span>
          </div>
          <div>
            <h2 className="cart-confirmation-title" id="delete-comment-dialog-title">
              {ui.deleteCommentDialogTitle || "Delete your review?"}
            </h2>
            <p className="cart-confirmation-message" id="delete-comment-dialog-message">
              {ui.deleteCommentDialogMessage ||
                "Are you sure you want to delete this review? This action cannot be undone."}
            </p>
          </div>
          <div className="cart-confirmation-actions">
            <button
              className="cart-confirmation-cancel"
              type="button"
              disabled={deletingComment}
              onClick={() => setPendingDeleteComment(null)}
            >
              {ui.cancel || "Cancel"}
            </button>
            <button
              className="cart-confirmation-confirm"
              type="button"
              disabled={deletingComment}
              onClick={() => void handleConfirmDelete()}
            >
              {deletingComment ? ui.deleting || "Deleting…" : ui.deleteReviewConfirm || "Delete Review"}
            </button>
          </div>
        </div>
      </BaseDialog>
    </section>
  );
}
