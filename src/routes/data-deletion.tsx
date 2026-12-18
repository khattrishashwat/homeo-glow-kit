import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Trash2, ShieldAlert, CheckCircle2, Mail, MessageCircle, Clock, Send, Loader2, ShieldCheck } from "lucide-react";
import { Section } from "@/components/site/Section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { contactApi } from "@/services/api";
import { useSettings } from "@/hooks/useSettings";
import { whatsappLink } from "@/components/site/FloatingActions";
import heroBg from "@/assets/hero-clinic-bg.jpg";

export const Route = createFileRoute("/data-deletion")({
  head: () => ({
    meta: [
      { title: "Data Deletion Instructions & Request | MD's HOMOEOPATHY" },
      {
        name: "description",
        content:
          "Instructions and request form to delete your personal data, WhatsApp preferences, or account records from MD's HOMOEOPATHY.",
      },
      { property: "og:title", content: "Data Deletion | MD's HOMOEOPATHY" },
      {
        property: "og:description",
        content: "Submit a request to delete your personal information from MD's HOMOEOPATHY.",
      },
    ],
  }),
  component: DataDeletionPage,
});

const cleanPhone = (val: string) => val.trim().replace(/[\s\-\(\)]/g, "");

const normalizePhone = (val: string) => {
  const cleaned = cleanPhone(val);
  if (/^(\+91)[6-9]\d{9}$/.test(cleaned)) return cleaned.slice(3);
  if (/^(91)[6-9]\d{9}$/.test(cleaned)) return cleaned.slice(2);
  if (/^0[6-9]\d{9}$/.test(cleaned)) return cleaned.slice(1);
  return cleaned;
};

const deletionRequestSchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name").max(100),
  phone: z
    .string()
    .trim()
    .min(1, "Please enter your registered mobile number")
    .refine((val) => {
      const cleaned = cleanPhone(val);
      if (/^[6-9]\d{9}$/.test(cleaned)) return true;
      if (/^(\+91|91)[6-9]\d{9}$/.test(cleaned)) return true;
      if (/^0[6-9]\d{9}$/.test(cleaned)) return true;
      if (/^\+?[0-9]{7,15}$/.test(cleaned)) return true;
      return false;
    }, "Enter a valid mobile number")
    .transform((val) => normalizePhone(val)),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address")
    .max(255),
  reason: z.string().trim().max(800).optional(),
});

function DataDeletionPage() {
  const { data: settings } = useSettings();
  const siteName = settings?.site_name || "MD's HOMOEOPATHY";
  const phone = settings?.phone || "+91 7668610031";
  const email = settings?.email || "mdshomoeopathy13@gmail.com";

  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    reason: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = deletionRequestSchema.safeParse(form);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Please check your details");
      return;
    }

    setSubmitting(true);
    try {
      const detail = parsed.data.reason
        ? `Reason / Scope: ${parsed.data.reason}`
        : "Requesting deletion of personal profile, contact details, and communication preferences.";

      await contactApi.create({
        name: parsed.data.name,
        phone: parsed.data.phone,
        email: parsed.data.email,
        message: `[DATA DELETION REQUEST]\n${detail}`,
        whatsappOptIn: false,
      });

      setSubmitted(true);
      setForm({ name: "", phone: "", email: "", reason: "" });
      toast.success("Data deletion request submitted. Our team will verify and process it shortly.");
    } catch (err: any) {
      toast.error(err?.message || "Could not submit your request. Please email us directly.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <section className="relative overflow-hidden py-14 md:py-20">
        <div
          className="absolute inset-0 bg-cover bg-bottom bg-no-repeat"
          style={{ backgroundImage: `url(${heroBg})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/90 via-background/80 to-background" />

        <div className="relative mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-leaf-soft px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-primary shadow-soft">
            <Trash2 className="h-4 w-4" /> User Data Rights
          </span>
          <h1 className="mt-4 font-display text-4xl md:text-5xl font-bold tracking-tight text-foreground">
            Data Deletion Instructions
          </h1>
          <p className="mt-3 text-base text-muted-foreground max-w-2xl mx-auto">
            Learn how to request removal of your personal information, WhatsApp opt-in data, or patient profile records
            from {siteName}.
          </p>
        </div>
      </section>

      <Section className="pt-4 pb-16">
        <div className="mx-auto max-w-5xl grid gap-8 lg:grid-cols-5">
          {/* Instructions */}
          <div className="lg:col-span-2 space-y-5">
            <div className="rounded-3xl border border-border bg-card p-6 shadow-soft space-y-4">
              <h2 className="font-display text-xl font-bold text-foreground">How to Delete Your Data</h2>
              <ol className="space-y-3 text-sm text-muted-foreground leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-leaf-soft text-xs font-bold text-primary">
                    1
                  </span>
                  <span>
                    Submit the <strong className="text-foreground">Data Deletion Request</strong> form on this page using
                    the mobile number and email linked to your appointment or order.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-leaf-soft text-xs font-bold text-primary">
                    2
                  </span>
                  <span>
                    Or email us at{" "}
                    <a href={`mailto:${email}?subject=Data%20Deletion%20Request`} className="font-semibold text-primary underline">
                      {email}
                    </a>{" "}
                    with subject <span className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">Data Deletion Request</span>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-leaf-soft text-xs font-bold text-primary">
                    3
                  </span>
                  <span>
                    To stop WhatsApp messages immediately, simply reply <strong className="text-foreground">STOP</strong> on
                    WhatsApp at any time.
                  </span>
                </li>
              </ol>
            </div>

            <div className="rounded-3xl border border-border bg-card p-6 shadow-soft space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Clock className="h-4 w-4 text-primary" /> Processing &amp; Retention Note
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                Once we verify your identity, your personal profile and communication preferences are deleted or
                anonymized within <strong className="text-foreground">7–15 business days</strong>.
              </p>
              <div className="rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                <span>
                  Financial payment audit logs, tax invoices, and statutory medical records may be retained strictly as
                  required by Indian law.
                </span>
              </div>
              <div className="pt-1 flex flex-col gap-2">
                <Button asChild variant="outline" size="sm" className="justify-start rounded-full">
                  <a href={`mailto:${email}?subject=Data%20Deletion%20Request`}>
                    <Mail className="h-4 w-4 mr-2 text-primary" /> Email {email}
                  </a>
                </Button>
                <Button asChild variant="outline" size="sm" className="justify-start rounded-full">
                  <a
                    href={whatsappLink("Hi, I would like to request deletion of my personal data.", settings?.social_links?.whatsapp || phone)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle className="h-4 w-4 mr-2 text-whatsapp" /> Request on WhatsApp
                  </a>
                </Button>
                <Link to="/privacy_policy" className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline pt-1">
                  <ShieldCheck className="h-3.5 w-3.5" /> Read our Privacy Policy
                </Link>
              </div>
            </div>
          </div>

          {/* Deletion Request Form */}
          <div className="lg:col-span-3">
            <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-card">
              {submitted ? (
                <div className="py-8 text-center space-y-4">
                  <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-leaf-soft text-primary">
                    <CheckCircle2 className="h-9 w-9" />
                  </div>
                  <h2 className="font-display text-2xl font-bold text-foreground">Request Received</h2>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto">
                    Your data deletion request has been logged with our clinic team. We will verify your details and
                    confirm deletion within 7–15 business days.
                  </p>
                  <div className="pt-2 flex flex-wrap justify-center gap-3">
                    <Button type="button" variant="outline" className="rounded-full" onClick={() => setSubmitted(false)}>
                      Submit Another Request
                    </Button>
                    <Button asChild variant="hero" className="rounded-full">
                      <Link to="/">Back to Home</Link>
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-foreground">Submit Data Deletion Request</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Provide the contact details associated with your appointments, orders, or WhatsApp updates.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="del-name">Full Name *</Label>
                    <Input
                      id="del-name"
                      required
                      placeholder="Enter your full name"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="del-phone">Registered Mobile Number *</Label>
                      <Input
                        id="del-phone"
                        type="tel"
                        required
                        placeholder="10-digit mobile number"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="del-email">Registered Email *</Label>
                      <Input
                        id="del-email"
                        type="email"
                        required
                        placeholder="you@example.com"
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="del-reason">What data would you like deleted? (Optional)</Label>
                    <Textarea
                      id="del-reason"
                      rows={4}
                      placeholder="e.g. Delete my WhatsApp opt-in, contact details, appointment records, or order account details..."
                      value={form.reason}
                      onChange={(e) => setForm({ ...form, reason: e.target.value })}
                    />
                  </div>

                  <Button type="submit" variant="hero" size="lg" className="w-full rounded-full" disabled={submitting}>
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Submitting Request...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" /> Submit Deletion Request
                      </>
                    )}
                  </Button>
                </form>
              )}
            </div>
          </div>
        </div>
      </Section>
    </>
  );
}
