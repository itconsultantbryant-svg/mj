"use client";

import { useEffect, useState } from "react";
import { DeliveryMap } from "@/components/storefront/delivery-map";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Clock3, MapPin, PackageCheck, Truck } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * @param {{ orderId: string; initialAssignments: any[] }} props
 */
export function OrderLiveTracking({ orderId, initialAssignments }) {
  const [assignments, setAssignments] = useState(initialAssignments || []);
  const [orderStatus, setOrderStatus] = useState("");
  const [deliveryConfirmed, setDeliveryConfirmed] = useState(false);
  const [timeline, setTimeline] = useState([]);
  const [destination, setDestination] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null);

  useEffect(() => {
    let cancelled = false;
    async function poll() {
      try {
        const res = await fetch(`/api/customer/orders/${orderId}/tracking`, { cache: "no-store" });
        const json = await res.json();
        if (cancelled || !json.success) return;
        setAssignments(json.data.assignments || []);
        setOrderStatus(json.data.orderStatus || "");
        setDeliveryConfirmed(Boolean(json.data.deliveryConfirmed));
        setTimeline(json.data.timeline || []);
        setDestination(json.data.destination || null);
        setUpdatedAt(new Date());
      } catch {
        /* keep polling */
      }
    }
    poll();
    const id = setInterval(poll, 8000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [orderId]);

  if (!assignments.length && !timeline.length) return null;

  const primary = assignments[0];
  const lat = primary?.riderLat;
  const lng = primary?.riderLng;
  const hasRiderFix = lat != null && lng != null;
  const latest = timeline[0];
  const destinationLabel = destination
    ? [destination.address, destination.city, destination.county].filter(Boolean).join(", ")
    : "";

  return (
    <div className="space-y-4 rounded-2xl border border-market-line bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-2 text-sm font-bold text-market-ink">
          <Truck className="h-4 w-4 text-market-blue" aria-hidden />
          Live order tracking
          <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse-dot" aria-hidden />
        </p>
        {orderStatus ? (
          <Badge variant="outline" className="capitalize">
            {orderStatus.replace(/_/g, " ")}
          </Badge>
        ) : null}
      </div>

      {deliveryConfirmed ? (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm font-semibold text-emerald-800" role="status">
          <PackageCheck className="h-4 w-4" aria-hidden />
          Delivered — confirmed by you. Thank you for shopping with Market Junction.
        </div>
      ) : latest ? (
        <p className="flex items-center gap-2 text-sm text-market-muted">
          <Clock3 className="h-4 w-4 shrink-0 text-market-blue" aria-hidden />
          <span>
            Latest: <strong className="text-market-ink">{latest.label}</strong>
            {latest.createdAt ? ` · ${new Date(latest.createdAt).toLocaleString()}` : ""}
          </span>
        </p>
      ) : null}

      {primary ? (
        <p className="flex flex-wrap items-center gap-x-2 text-sm capitalize text-market-muted">
          <span className="font-semibold text-market-ink">{primary.status.replace(/_/g, " ")}</span>
          {primary.rider?.name ? <span>· Rider {primary.rider.name}</span> : null}
          {primary.rider?.phone ? <span>· {primary.rider.phone}</span> : null}
          {primary.etaMinutes ? <span>· ETA ~{primary.etaMinutes} min</span> : null}
        </p>
      ) : null}

      <DeliveryMap lat={hasRiderFix ? lat : null} lng={hasRiderFix ? lng : null} label="Rider live location" />

      {destinationLabel ? (
        <p className="flex items-center gap-1.5 text-xs text-market-muted">
          <MapPin className="h-3.5 w-3.5 text-market-blue" aria-hidden />
          Delivering to: <span className="font-semibold text-market-ink">{destinationLabel}</span>
        </p>
      ) : null}

      {timeline.length ? (
        <ol className="space-y-2 border-t border-market-line pt-3">
          {timeline.slice(0, 6).map((event, index) => (
            <li key={`${event.status}-${event.createdAt}-${index}`} className="flex items-start gap-2 text-xs">
              <CheckCircle2
                className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", index === 0 ? "text-market-blue" : "text-market-line")}
                aria-hidden
              />
              <span className="min-w-0">
                <span className="font-semibold text-market-ink">{event.label}</span>
                <span className="text-market-muted">
                  {" "}
                  · {event.createdAt ? new Date(event.createdAt).toLocaleString() : ""}
                </span>
                {event.comment ? <span className="block text-market-muted">{event.comment}</span> : null}
              </span>
            </li>
          ))}
        </ol>
      ) : null}

      <p className="text-[11px] text-market-muted">
        Refreshes every 8 seconds while this page is open.
        {updatedAt ? ` Last updated ${updatedAt.toLocaleTimeString()}.` : ""}
      </p>
    </div>
  );
}
