"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const FIELDS = [
  { key: "greetingEnabled", label: "Proactive greeting", type: "checkbox", hint: "Show a first-visit hint after the configured delay. Never speaks or opens the chat automatically." },
  { key: "greetingDelayMs", label: "First greeting delay (ms)", type: "number", min: 3000, max: 120000, step: 1000 },
  { key: "greetingFrequencyHours", label: "Greeting frequency (hours)", type: "number", min: 1, max: 720 },
  { key: "followUpEnabled", label: "Follow-up hint", type: "checkbox", hint: "One gentle follow-up after the first greeting, only when the shopper has not interacted with the assistant." },
  { key: "followUpDelayMs", label: "Follow-up delay (ms)", type: "number", min: 10000, max: 600000, step: 5000 },
  { key: "escalationEnabled", label: "Support escalation", type: "checkbox" },
  { key: "supportEmail", label: "Support email", type: "email" },
  { key: "supportUrl", label: "Support URL", type: "url" },
  { key: "failedPaymentFollowup", label: "Failed-payment follow-up", type: "checkbox", hint: "Let the assistant explain failed payments and link to support without asking for PINs or OTPs." },
];

/** Admin editor for customer-facing assistant timing and escalation behavior. */
export function AssistantSettingsForm() {
  const [values, setValues] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/admin/assistant/settings", { cache: "no-store" })
      .then((res) => res.json())
      .then((json) => {
        if (json.success) setValues(json.data.settings);
      })
      .catch(() => toast.error("Could not load assistant settings"));
  }, []);

  function update(key, value) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  async function save(event) {
    event.preventDefault();
    if (!values) return;
    setSaving(true);
    const payload = {
      values: {
        greeting_enabled: values.greetingEnabled,
        greeting_delay_ms: values.greetingDelayMs,
        greeting_frequency_hours: values.greetingFrequencyHours,
        follow_up_enabled: values.followUpEnabled,
        follow_up_delay_ms: values.followUpDelayMs,
        escalation_enabled: values.escalationEnabled,
        support_email: values.supportEmail,
        support_url: values.supportUrl,
        failed_payment_followup: values.failedPaymentFollowup,
      },
    };
    try {
      const res = await fetch("/api/admin/assistant/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Could not save settings");
      setValues(json.data);
      toast.success("Assistant settings saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save settings");
    } finally {
      setSaving(false);
    }
  }

  if (!values) return <p className="text-sm text-muted-foreground">Loading assistant settings…</p>;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Assistant behavior</CardTitle>
      </CardHeader>
      <CardContent>
        <form className="grid gap-4 md:grid-cols-2" onSubmit={save}>
          {FIELDS.map((field) => {
            const id = `assistant-${field.key}`;
            if (field.type === "checkbox") {
              return (
                <label key={field.key} htmlFor={id} className="flex items-start gap-2 rounded-md border p-3 text-sm">
                  <input
                    id={id}
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 accent-primary"
                    checked={Boolean(values[field.key])}
                    onChange={(event) => update(field.key, event.target.checked)}
                  />
                  <span>
                    <span className="font-medium">{field.label}</span>
                    {field.hint ? <span className="block text-xs text-muted-foreground">{field.hint}</span> : null}
                  </span>
                </label>
              );
            }
            return (
              <div key={field.key} className="space-y-2">
                <Label htmlFor={id}>{field.label}</Label>
                <Input
                  id={id}
                  type={field.type}
                  min={field.min}
                  max={field.max}
                  step={field.step}
                  required={field.key === "supportEmail" && values.escalationEnabled}
                  value={values[field.key] ?? ""}
                  onChange={(event) => update(field.key, event.target.value)}
                />
              </div>
            );
          })}
          <div className="md:col-span-2">
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save assistant settings"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
