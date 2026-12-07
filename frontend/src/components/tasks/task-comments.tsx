"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MessageSquare, Pencil, Trash2 } from "lucide-react";
import { memo, useState, type FormEvent } from "react";

import { useProjectContext } from "@/components/project/project-context";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { api, ApiError, errorMessage } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { keys, useComments, useMe } from "@/lib/queries";
import type { Comment } from "@/types/api";

import { useReportUnsaved } from "./unsaved-changes";

const MAX = 10_000;

/** CMT-1 to CMT-4. Authors edit their own comments; comments.delete moderates any (A-6). */
export function TaskComments({ number }: { number: number }) {
  const { publicId, can } = useProjectContext();
  const comments = useComments(publicId, number, true);
  const me = useMe();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [body, setBody] = useState("");
  useReportUnsaved(body.trim() !== "");
  const [deleting, setDeleting] = useState<Comment | null>(null);
  const url = `/projects/${publicId}/tasks/${number}/comments`;

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: keys.comments(publicId, number) });
    queryClient.invalidateQueries({ queryKey: keys.task(publicId, number) });
  };

  const add = useMutation({
    mutationFn: (text: string) => api<Comment>(url, { method: "POST", body: { body: text } }),
    onSuccess: (_comment, sent) => {
      // Clear the box only if it still holds what was sent: the user may already be typing the next one.
      setBody((current) => (current.trim() === sent ? "" : current));
      refresh();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const remove = useMutation({
    mutationFn: (comment: Comment) => api(`${url}/${comment.id}`, { method: "DELETE" }),
    onSuccess: () => {
      setDeleting(null);
      refresh();
      toast.success("Comment deleted");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  function submit(event?: FormEvent) {
    event?.preventDefault();
    const text = body.trim();
    if (text && !add.isPending) add.mutate(text);
  }

  const items = comments.data?.pages.flatMap((page) => page.items) ?? [];
  const total = comments.data?.pages[0]?.pagination.total_items ?? 0;
  const canModerate = can("comments", "delete");
  const canEditOwn = can("comments", "edit");

  return (
    <section aria-labelledby="comments-heading" className="flex flex-col gap-4 px-6 py-5">
      <h3 id="comments-heading" className="flex items-center gap-2 text-sm font-semibold">
        <MessageSquare className="size-4 text-zinc-500" aria-hidden="true" />
        Comments
        {total > 0 && <span className="font-normal text-zinc-500">{total}</span>}
      </h3>

      {comments.isPending ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : comments.isError ? (
        <ErrorState error={comments.error} onRetry={() => comments.refetch()} />
      ) : items.length === 0 ? (
        <p className="text-[13px] text-zinc-500">No comments yet.</p>
      ) : (
        <ol className="flex flex-col gap-4">
          {items.map((comment) => {
            const mine = comment.author.id === me.data?.id;
            return (
              <CommentItem
                key={comment.id}
                comment={comment}
                url={url}
                canEdit={mine && canEditOwn}
                canDelete={(mine && canEditOwn) || canModerate}
                onDelete={setDeleting}
                onSaved={refresh}
              />
            );
          })}
        </ol>
      )}
      {comments.hasNextPage && (
        <Button size="sm" className="self-start" loading={comments.isFetchingNextPage} onClick={() => comments.fetchNextPage()}>
          Show more comments
        </Button>
      )}

      {can("comments", "create") && (
        <form onSubmit={submit} className="flex flex-col gap-2">
          <label htmlFor="new-comment" className="sr-only">
            Add a comment
          </label>
          <Textarea
            id="new-comment"
            rows={3}
            maxLength={MAX}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
            }}
            placeholder="Write a comment…"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-zinc-500">Ctrl + Enter to send</span>
            <Button type="submit" variant="primary" size="md" loading={add.isPending} disabled={!body.trim()}>
              Comment
            </Button>
          </div>
        </form>
      )}

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting)}
        loading={remove.isPending}
        title="Delete this comment?"
        confirmLabel="Delete comment"
      >
        This can&apos;t be undone.
      </ConfirmDialog>
    </section>
  );
}

const CommentItem = memo(function CommentItem({
  comment,
  url,
  canEdit,
  canDelete,
  onDelete,
  onSaved,
}: {
  comment: Comment;
  url: string;
  canEdit: boolean;
  canDelete: boolean;
  onDelete: (comment: Comment) => void;
  onSaved: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(comment.body);
  const [error, setError] = useState<string | null>(null);
  useReportUnsaved(editing && text.trim() !== comment.body.trim());

  const save = useMutation({
    mutationFn: () =>
      api<Comment>(`${url}/${comment.id}`, {
        method: "PATCH",
        body: { body: text.trim(), expected_updated_at: comment.updated_at },
      }),
    onSuccess: () => {
      setEditing(false);
      setError(null);
      onSaved();
    },
    onError: (e) => {
      if (e instanceof ApiError && e.code === "stale_update") {
        setError("This comment changed in the meantime. Reloaded it; your text is kept.");
        onSaved();
      } else setError(errorMessage(e));
    },
  });

  return (
    <li className="flex gap-3">
      <Avatar user={comment.author} size="sm" className="mt-0.5" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-2 text-xs text-zinc-500">
          <span className="text-[13px] font-semibold text-zinc-900">{comment.author.name}</span>
          <time dateTime={comment.created_at}>{timeAgo(comment.created_at)}</time>
          {comment.is_edited && <span>· edited</span>}
          {!editing && (canEdit || canDelete) && (
            <span className="ml-auto flex gap-0.5">
              {canEdit && (
                <Button variant="ghost" size="icon-sm" aria-label="Edit comment" onClick={() => setEditing(true)}>
                  <Pencil className="size-3.5" aria-hidden="true" />
                </Button>
              )}
              {canDelete && (
                <Button variant="ghost" size="icon-sm" aria-label="Delete comment" onClick={() => onDelete(comment)}>
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </Button>
              )}
            </span>
          )}
        </div>
        {editing ? (
          <div className="flex flex-col gap-2">
            <label htmlFor={`comment-${comment.id}`} className="sr-only">
              Edit comment
            </label>
            <Textarea id={`comment-${comment.id}`} rows={3} maxLength={MAX} value={text} onChange={(e) => setText(e.target.value)} autoFocus />
            {error && <p className="text-[13px] text-red-700">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button
                size="sm"
                onClick={() => {
                  setEditing(false);
                  setText(comment.body);
                  setError(null);
                }}
              >
                Cancel
              </Button>
              <Button size="sm" variant="primary" loading={save.isPending} disabled={!text.trim()} onClick={() => save.mutate()}>
                Save
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-sm leading-relaxed whitespace-pre-wrap text-zinc-800">{comment.body}</p>
        )}
      </div>
    </li>
  );
});
