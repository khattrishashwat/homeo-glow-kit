import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Clock, Loader2, QrCode, ShieldCheck, Stethoscope, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { clinicCheckinApi } from "@/services/api";

export const Route = createFileRoute("/clinic-checkin")({
  head: () => ({
    meta: [
      { title: "Clinic Self Check-In — MD's HOMOEOPATHY" },
      {
        name: "description",
        content: "Quick walk-in patient registration and clinic check-in at MD's HOMOEOPATHY.",
      },
    ],
  }),
  component: ClinicCheckinPage,
});

const QUICK_CONCERNS = [
  "General Consultation",
  "Hair Fall",
  "Skin Issues",
  "PCOD",
  "Thyroid",
  "Allergy / Sinus",
  "Other",
];

function cleanPhone(val: string) {
  return val.trim().replace(/[\s\-\(\)]/g, "");
}

function normalizePhone(val: string) {
  const cleaned = cleanPhone(val);
  if (/^(\+91)[6-9]\d{9}$/.test(cleaned)) return cleaned.slice(3);
  if (/^(91)[6-9]\d{9}$/.test(cleaned)) return cleaned.slice(2);
  if (/^0[6-9]\d{9}$/.test(cleaned)) return cleaned.slice(1);
  return cleaned;
}

function ClinicCheckinPage() {
  const [form, setForm] = useState({
    name: "",
    phone: "",
    age: "",
    gender: "",
    email: "",
    city: "",
    address: "",
    concern: "General Consultation",
    customConcern: "",
    paymentMethod: "cash" as "cash" | "upi",
    whatsappOptIn: true,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<{
    patientId: string;
    patientName: string;
    appointmentTime?: string;
    amount: number;
    paymentMethod: string;
    isNewPatient: boolean;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = form.name.trim();
    const normalized = normalizePhone(form.phone);

    if (trimmedName.length < 2) {
      toast.error("Please enter your full name");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(normalized) && !/^\+?[0-9]{7,15}$/.test(normalized)) {
      toast.error("Please enter a valid 10-digit mobile number");
      return;
    }
    if (form.concern === "Other" && !form.customConcern.trim()) {
      toast.error("Please describe your health concern");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await clinicCheckinApi.submit({
        name: trimmedName,
        phone: normalized,
        age: form.age.trim() ? Number(form.age) : undefined,
        gender: form.gender || undefined,
        email: form.email.trim() || undefined,
        city: form.city.trim() || undefined,
        address: form.address.trim() || undefined,
        concern: form.concern,
        customConcern: form.concern === "Other" ? form.customConcern.trim() : undefined,
        paymentMethod: form.paymentMethod,
        whatsappOptIn: form.whatsappOptIn,
      });

      const payload = res?.data;
      setConfirmation({
        patientId: payload?.patient?.patientId || payload?.appointment?.customerId || "Registered",
        patientName: payload?.patient?.name || trimmedName,
        appointmentTime: payload?.appointment?.appointmentTime || "Today",
        amount: Number(payload?.appointment?.totalAmount ?? payload?.appointment?.amount ?? 200),
        paymentMethod: form.paymentMethod,
        isNewPatient: Boolean(payload?.isNewPatient),
      });
      toast.success("Check-in completed! Please show your Patient ID at the desk.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not complete check-in. Please try again.";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="min-h-[82vh] bg-gradient-to-b from-emerald-50/70 via-background to-background py-8 px-4 sm:py-12">
      <div className="mx-auto max-w-lg">
        <div className="mb-6 text-center space-y-2">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <QrCode className="h-6 w-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Clinic Walk-In Check-In
          </h1>
          <p className="text-sm text-muted-foreground">
            Enter your details once — your clinic Patient ID &amp; visit will be sent straight to the doctor’s desk.
          </p>
        </div>

        {confirmation ? (
          <div className="rounded-2xl border border-emerald-200 bg-card p-6 shadow-sm space-y-5 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-8 w-8" />
            </div>

            <div className="space-y-1">
              <h2 className="text-xl font-bold text-foreground">
                {confirmation.isNewPatient ? "Welcome to MD’s Homoeopathy!" : "Welcome Back!"}
              </h2>
              <p className="text-sm text-muted-foreground">
                Your check-in is registered. Please wait for your turn at the clinic.
              </p>
            </div>

            <div className="rounded-xl bg-muted/50 border p-4 space-y-2.5 text-sm text-left">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Patient ID:</span>
                <span className="font-mono font-bold text-primary bg-primary/10 px-2.5 py-0.5 rounded">
                  {confirmation.patientId}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Patient Name:</span>
                <span className="font-semibold text-foreground">{confirmation.patientName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Check-In Time:</span>
                <span className="font-medium text-foreground flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                  {confirmation.appointmentTime}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Clinic Fee:</span>
                <span className="font-semibold text-foreground">
                  ₹{confirmation.amount} ({confirmation.paymentMethod.toUpperCase()} at reception)
                </span>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => {
                setConfirmation(null);
                setForm({
                  name: "",
                  phone: "",
                  age: "",
                  gender: "",
                  email: "",
                  city: "",
                  address: "",
                  concern: "General Consultation",
                  customConcern: "",
                  paymentMethod: "cash",
                  whatsappOptIn: true,
                });
              }}
            >
              <UserCheck className="mr-2 h-4 w-4" /> Register Another Patient / Family Member
            </Button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border bg-card p-5 sm:p-6 shadow-sm space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="checkin-name">Full Name *</Label>
              <Input
                id="checkin-name"
                required
                placeholder="Enter your full name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="checkin-phone">Mobile Number *</Label>
                <Input
                  id="checkin-phone"
                  type="tel"
                  required
                  placeholder="10-digit mobile number"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label htmlFor="checkin-age">Age (Yrs)</Label>
                  <Input
                    id="checkin-age"
                    type="number"
                    min={0}
                    max={130}
                    placeholder="e.g. 28"
                    value={form.age}
                    onChange={(e) => setForm({ ...form, age: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="checkin-gender">Gender</Label>
                  <select
                    id="checkin-gender"
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    className="w-full h-10 rounded-md border border-input bg-background px-2.5 text-sm"
                  >
                    <option value="">Select</option>
                    <option value="M">Male</option>
                    <option value="F">Female</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Health Concern *</Label>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_CONCERNS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setForm({ ...form, concern: c })}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      form.concern === c
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input bg-background text-foreground hover:bg-muted"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
              {form.concern === "Other" && (
                <Input
                  className="mt-2"
                  placeholder="Describe your health concern..."
                  value={form.customConcern}
                  onChange={(e) => setForm({ ...form, customConcern: e.target.value })}
                />
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="checkin-city">City / Area (Optional)</Label>
                <Input
                  id="checkin-city"
                  placeholder="e.g. Mathura"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="checkin-email">Email (Optional)</Label>
                <Input
                  id="checkin-email"
                  type="email"
                  placeholder="email@example.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Payment at Clinic Reception</Label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "cash", label: "Cash at Reception" },
                    { id: "upi", label: "Clinic UPI Scan" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setForm({ ...form, paymentMethod: opt.id })}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      form.paymentMethod === opt.id
                        ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                        : "border-input bg-background text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-start gap-2.5 pt-1">
              <Checkbox
                id="checkin-wa-optin"
                checked={form.whatsappOptIn}
                onCheckedChange={(v) => setForm({ ...form, whatsappOptIn: Boolean(v) })}
              />
              <label htmlFor="checkin-wa-optin" className="text-xs text-muted-foreground leading-relaxed cursor-pointer">
                Send my <strong className="text-foreground">MD&apos;s Homoeopathy Patient ID</strong> and clinic updates on WhatsApp. (Reply STOP anytime to opt out.)
              </label>
            </div>

            <Button type="submit" className="w-full h-11 text-sm font-semibold" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting Check-In...
                </>
              ) : (
                <>
                  <Stethoscope className="mr-2 h-4 w-4" /> Complete Clinic Check-In
                </>
              )}
            </Button>

            <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground pt-1">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Your details are saved securely to MD’s Homoeopathy patient records.
            </p>
          </form>
        )}
      </div>
    </section>
  );
}
