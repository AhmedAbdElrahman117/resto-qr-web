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
import { AnimatedFeedback } from "@/components/shared/AnimatedFeedback";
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
  const [editError, setEditError] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [pendingDeleteComment, setPendingDeleteComment] = useState<RestaurantComment | null>(null);
  const [deletingComment, setDeletingComment] = useState(false);

  const reviewerId = user?.id ?? null;

  useEffect(() => {
    setComments(initialComments);
    setTotalCount(initialTotal);
    setTotalPages(Math.max(1, Math.ceil(initialTotal / 20)));
    setCurrentPage(1);
  }, [initialComments, initialTotal, restaurantId]);

  // Close 3-dot comment options menu on outside click or Escape
  useEffect(() => {
    if (!openMenuId) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest(".comment-options")) {
        setOpenMenuId(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenuId(null);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenuId]);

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
          guestId: reviewerId,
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
    [language, restaurantId, reviewerId]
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
    if (editRating < 1 || editRating > 5) {
      setEditError(ui.reviewsValidationBody || "Please select a star rating.");
      return;
    }
    setSavingEdit(true);
    setEditError("");
    try {
      await updateRestaurantComment({
        commentId,
        restaurantId,
        guestId: reviewerId,
        rating: editRating,
        comment: editText
      });
      setEditingId(null);
      await Promise.all([loadCommentsPage(currentPage, true), onRatingUpdated()]);
    } catch (err) {
      reportError(err, { feature: "menu-comments-update", restaurantId, language });
      setEditError(
        err instanceof RestoQRFetchError
          ? err.userMessage
          : ui.commentSubmitErrorGeneric || "Could not update your review right now."
      );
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
        guestId: reviewerId
      });
      setPendingDeleteComment(null);
      const nextPage = comments.length <= 1 && currentPage > 1 ? currentPage - 1 : currentPage;
      await Promise.all([loadCommentsPage(nextPage, true), onRatingUpdated()]);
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
            {ui.reviewsTitle || "Ratings & Reviews"}
          </h2>
          <p className="menu-reviews-subtitle" id="menu-reviews-subtitle">
            {ui.reviewsSubtitle || "See what diners say and share your experience."}
          </p>
        </div>
        <div className="menu-reviews-summary" id="menu-reviews-summary">
          <span className="menu-reviews-avg" id="menu-reviews-avg">{displayAvg}</span>
          <div className="menu-reviews-summary-meta">
            <div className="menu-reviews-summary-stars" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((star) => (
                <span
                  key={star}
                  className={`material-symbols-outlined comment-star${star <= roundedStars ? " is-filled" : ""}`}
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
            <AnimatedFeedback
              message={feedback.text}
              tone={feedback.type}
              className="menu-review-form-feedback"
            />
          )}
          <button className="menu-review-submit" id="menu-review-submit" type="submit" disabled={submitting}>
            <span className="material-symbols-outlined menu-review-submit-icon" aria-hidden="true">send</span>
            <span>{submitting ? ui.reviewsSubmitting || "Posting…" : ui.reviewsSubmit || "Post Review"}</span>
          </button>
        </div>
      </form>

      <div className="menu-comments-list" id="menu-comments-list" aria-live="polite">
        {loadingPage &&
          Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="comment-card comment-card-shimmer" aria-hidden="true">
              <div className="comment-avatar shimmer-block" />
              <div className="comment-card-body">
                <div className="comment-card-header">
                  <span className="shimmer-block shimmer-line shimmer-line-comment-name" />
                  <span className="shimmer-block shimmer-line shimmer-line-comment-stars" />
                </div>
                <span className="shimmer-block shimmer-line shimmer-line-comment-text" />
                <span className="shimmer-block shimmer-line shimmer-line-comment-text is-short" />
              </div>
            </div>
          ))}

        {!loadingPage && comments.length === 0 && (
          <div className="comments-empty-state">
            <span className="material-symbols-outlined comments-empty-icon" aria-hidden="true">
              rate_review
            </span>
            <h3 className="comments-empty-title">{ui.commentsEmptyTitle || "No reviews yet"}</h3>
            <p className="comments-empty-description">
              {ui.commentsEmptyDescription || "Be the first to rate and review this restaurant."}
            </p>
          </div>
        )}

        {!loadingPage &&
          comments.map((c) => {
            const isEditing = editingId === c.id;
            return (
              <article
                key={c.id}
                className={`comment-card${isEditing ? " is-editing" : ""}`}
                data-comment-id={c.id}
              >
                <div className="comment-avatar" aria-hidden="true">
                  {getUserInitials(c.userName)}
                </div>

                <div className="comment-card-body">
                  <div className="comment-card-header">
                    <div className="comment-author-wrap">
                      <h4 className="comment-author" dir="auto">{c.userName}</h4>
                      {c.createdAt && (
                        <time className="comment-date" dateTime={c.createdAt}>
                          {formatCommentDate(c.createdAt)}
                        </time>
                      )}
                    </div>

                    <div className="comment-header-meta">
                      {!isEditing && c.rating !== null && c.rating >= 1 && (
                        <div className="comment-stars" aria-label={`${c.rating} / 5`}>
                          {[1, 2, 3, 4, 5].map((star) => (
                            <span
                              key={star}
                              className={`material-symbols-outlined comment-star${star <= (c.rating ?? 0) ? " is-filled" : ""}`}
                              aria-hidden="true"
                            >
                              star
                            </span>
                          ))}
                          <span className="comment-rating-value">{`${c.rating}.0`}</span>
                        </div>
                      )}

                      {c.isOwner && !isEditing && (
                        <div className="comment-options">
                          <button
                            type="button"
                            className="comment-options-btn"
                            aria-haspopup="menu"
                            aria-label={ui.commentOptionsAria || "Review actions"}
                            aria-expanded={openMenuId === c.id}
                            onClick={() => setOpenMenuId((prev) => (prev === c.id ? null : c.id))}
                          >
                            <span className="material-symbols-outlined" aria-hidden="true">more_vert</span>
                          </button>
                          {openMenuId === c.id && (
                            <div className="comment-options-menu" role="menu">
                              <button
                                type="button"
                                role="menuitem"
                                className="comment-options-item"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setEditingId(c.id);
                                  setEditRating(c.rating ?? 5);
                                  setEditText(c.comment || "");
                                  setEditError("");
                                }}
                              >
                                <span className="material-symbols-outlined" aria-hidden="true">edit</span>
                                <span>{ui.commentEditAction || "Edit"}</span>
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                className="comment-options-item is-danger"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setPendingDeleteComment(c);
                                }}
                              >
                                <span className="material-symbols-outlined" aria-hidden="true">delete</span>
                                <span>{ui.commentDeleteAction || "Delete"}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {isEditing ? (
                    <form
                      className="comment-edit-form"
                      noValidate
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleSaveEdit(c.id);
                      }}
                    >
                      <div className="star-rating-input comment-edit-stars" role="radiogroup">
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
                      {editError && (
                        <AnimatedFeedback
                          message={editError}
                          tone="error"
                          className="menu-review-form-feedback comment-edit-feedback"
                        />
                      )}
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
                          type="submit"
                          className="comment-edit-save"
                          disabled={savingEdit}
                        >
                          {savingEdit ? ui.commentSavingAction || "Saving…" : ui.commentSaveAction || "Save Changes"}
                        </button>
                      </div>
                    </form>
                  ) : (
                    c.comment && (
                      <p className="comment-text" dir="auto">
                        {c.comment}
                      </p>
                    )
                  )}
                </div>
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
              {deletingComment ? ui.commentDeletingAction || "Deleting…" : ui.deleteCommentConfirm || "Delete Review"}
            </button>
          </div>
        </div>
      </BaseDialog>
    </section>
  );
}
