import { prisma } from "@/lib/prisma";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FeedbackActions } from "@/components/admin/feedback-actions";
import { MessageSquareText, Star } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = { title: "Customer feedback" };

const STATUS_TONE = {
  new: "default",
  reviewed: "secondary",
  resolved: "outline",
};

export default async function AdminFeedbackPage() {
  const [items, counts] = await Promise.all([
    prisma.feedback.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.feedback.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);

  const countFor = (status) => counts.find((c) => c.status === status)?._count?._all || 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Customer feedback</h1>
        <p className="text-sm text-muted-foreground">
          App feedback sent from the storefront. {countFor("new")} new ·{" "}
          {countFor("reviewed")} reviewed · {countFor("resolved")} resolved.
        </p>
      </div>

      {items.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No feedback yet. Submissions from the home page will appear here.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <Card key={item.id}>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <MessageSquareText className="h-4 w-4 text-primary" aria-hidden />
                    {item.subject || "App feedback"}
                  </CardTitle>
                  <Badge variant={STATUS_TONE[item.status] || "outline"}>{item.status}</Badge>
                  {item.rating ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600">
                      <Star className="h-3.5 w-3.5 fill-current" aria-hidden />
                      {item.rating}/5
                    </span>
                  ) : null}
                  <span className="text-xs text-muted-foreground">
                    {new Date(item.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {[item.name, item.email, item.phone].filter(Boolean).join(" · ") || "Anonymous"}
                  {item.source ? ` · via ${item.source}` : ""}
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="whitespace-pre-line text-sm leading-relaxed">{item.message}</p>
                {item.aiReply ? (
                  <div className="rounded-lg bg-muted/60 p-3 text-sm">
                    <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      AI acknowledgment sent to customer
                    </p>
                    <p className="leading-relaxed">{item.aiReply}</p>
                  </div>
                ) : null}
                <FeedbackActions id={item.id} status={item.status} />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
