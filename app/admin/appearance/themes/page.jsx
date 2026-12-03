import { SettingsForm } from "@/components/admin/settings-form";

export const metadata = { title: "Themes" };

export default function AdminThemesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Theme</h1>
        <p className="text-sm text-muted-foreground">
          Market Junction ships with a single, fully-branded theme (navy &amp; signal red). Tune the primary palette below to
          match seasonal campaigns.
        </p>
      </div>

      <SettingsForm
        group="theme"
        title="Active theme"
        description="Values are stored in Setting and read at build time. Re-deploy after changing."
        fields={[
          { key: "theme_id", label: "Theme identifier", default: "market-junction" },
          { key: "primary_color", label: "Primary color (HEX)", default: "#002161" },
          { key: "accent_color", label: "Accent color (HEX)", default: "#E11A26" },
          { key: "font_family", label: "Font family", default: "Geist, system-ui, sans-serif" },
        ]}
      />
    </div>
  );
}
