import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  Calendar,
  CheckCircle2,
  Mail,
  MessageSquare,
  Send,
  ShieldAlert,
  Clock,
  Phone,
  MapPin,
} from 'lucide-react';
import { db, getWorkspaceAccessToken, handleFirestoreError, OperationType } from '../firebase';
import { SERVICES_LIST, STORE_INFO } from '../data/seedData';
import { fireConfetti } from './fx/confetti';
import { sendBookingEmailViaGmail, syncBookingToGoogleCalendar } from '../services/workspaceApi';
import type { ServiceBooking, SiteSettings } from '../types';

interface BookingSystemProps {
  user: User | null;
  siteSettings: SiteSettings;
  userBookings: ServiceBooking[];
  prefill: {
    serviceType?: string;
    vehicleInfo?: string;
    vin?: string;
    tireSize?: string;
    notes?: string;
  };
  onSignInGoogle: () => Promise<void>;
  onBookingCreated: () => void;
}

const TIME_SLOTS = [
  '08:30 AM',
  '09:30 AM',
  '10:30 AM',
  '11:30 AM',
  '01:00 PM',
  '02:00 PM',
  '03:30 PM',
  '04:30 PM',
];

function getTomorrowIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
}

function generateConfirmationCode(): string {
  return `MT${Math.floor(1000 + Math.random() * 9000)}`;
}

export function BookingSystem({
  user,
  siteSettings,
  userBookings,
  prefill,
  onSignInGoogle,
  onBookingCreated,
}: BookingSystemProps) {
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [serviceType, setServiceType] = useState(
    prefill.serviceType || SERVICES_LIST[0].name,
  );
  const [vehicleInfo, setVehicleInfo] = useState(prefill.vehicleInfo || '');
  const [vin, setVin] = useState(prefill.vin || '');
  const [tireSize, setTireSize] = useState(prefill.tireSize || '');
  const [preferredDate, setPreferredDate] = useState(getTomorrowIso());
  const [preferredTime, setPreferredTime] = useState('10:30 AM');
  const [notes, setNotes] = useState(prefill.notes || '');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Active booking receipt & SMS confirmation thread
  const [activeBooking, setActiveBooking] = useState<ServiceBooking | null>(null);
  const [smsMessages, setSmsMessages] = useState<
    Array<{ sender: 'shop' | 'customer'; text: string; time: string }>
  >([]);
  const [smsInput, setSmsInput] = useState('');
  const [smsBusy, setSmsBusy] = useState(false);
  const [smsGatewayMode, setSmsGatewayMode] = useState<'twilio_live' | 'interactive_gateway'>(
    'interactive_gateway',
  );

  // Explicit confirmation modal before mutating Google Calendar & Gmail (mandatory Workspace rule)
  const [workspaceModalOpen, setWorkspaceModalOpen] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [calendarLink, setCalendarLink] = useState<string | null>(null);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  // Celebrate a successful reservation 🎉
  const activeBookingId = activeBooking?.id;
  React.useEffect(() => {
    if (activeBookingId) fireConfetti();
  }, [activeBookingId]);

  // Keep prefill synced when user clicks Book from Fitment or Inventory
  React.useEffect(() => {
    if (prefill.serviceType) setServiceType(prefill.serviceType);
    if (prefill.vehicleInfo) setVehicleInfo(prefill.vehicleInfo);
    if (prefill.vin) setVin(prefill.vin);
    if (prefill.tireSize) setTireSize(prefill.tireSize);
    if (prefill.notes) setNotes(prefill.notes);
  }, [prefill]);

  React.useEffect(() => {
    if (user) {
      if (!customerName && user.displayName) setCustomerName(user.displayName);
      if (!customerEmail && user.email) setCustomerEmail(user.email);
    }
  }, [user, customerName, customerEmail]);

  const handleBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user) {
      setError('Please sign in with Google below so we can save your appointment, enable SMS confirmation, and sync to Google Calendar.');
      return;
    }

    const cleanName = customerName.trim().slice(0, 100);
    const cleanEmail = customerEmail.trim().slice(0, 150);
    const cleanPhone = customerPhone.trim().slice(0, 30);
    const cleanVehicle = vehicleInfo.trim().slice(0, 140);

    if (cleanName.length < 2 || cleanPhone.length < 7 || cleanVehicle.length < 2) {
      setError('Please enter your full name, mobile phone number (for SMS confirmation), and vehicle details.');
      return;
    }

    setSubmitting(true);
    try {
      const bookingId = `bk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const confirmationCode = generateConfirmationCode();

      const payload = {
        customerId: user.uid,
        customerName: cleanName,
        customerEmail: cleanEmail || user.email || 'customer@example.com',
        customerPhone: cleanPhone,
        serviceType: serviceType.slice(0, 80),
        vehicleInfo: cleanVehicle,
        vin: vin.trim().toUpperCase().slice(0, 24),
        tireSize: tireSize.trim().slice(0, 40),
        preferredDate: preferredDate.slice(0, 20),
        preferredTime: preferredTime.slice(0, 20),
        notes: notes.trim().slice(0, 500),
        status: 'pending_sms' as const,
        smsConfirmed: false,
        smsReplyText: '',
        confirmationCode,
        calendarEventId: '',
        emailSent: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(doc(db, 'bookings', bookingId), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `bookings/${bookingId}`);
      }

      // Trigger backend SMS notification & shop alert
      const smsRes = await fetch('/api/notifications/booking-sms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: cleanName,
          customerPhone: cleanPhone,
          serviceType,
          preferredDate,
          preferredTime,
          vehicleInfo: cleanVehicle,
          confirmationCode,
        }),
      });
      const smsData = (await smsRes.json()) as {
        smsMode?: 'twilio_live' | 'interactive_gateway';
        customerMessage?: string;
      };

      const createdBooking: ServiceBooking = {
        id: bookingId,
        ...payload,
      };
      setActiveBooking(createdBooking);
      setSmsGatewayMode(smsData.smsMode || 'interactive_gateway');
      setSmsMessages([
        {
          sender: 'shop',
          text:
            smsData.customerMessage ||
            `Masters Tire Oshawa (312 Bloor St W): Hi ${cleanName}, your ${serviceType} is reserved for ${preferredDate} at ${preferredTime}. Reply 1 or YES to confirm (Ref: ${confirmationCode}).`,
          time: 'Just now',
        },
      ]);
      setCalendarLink(null);
      setSyncFeedback(null);
      onBookingCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create booking.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendSmsReply = async (replyValue: string) => {
    if (!activeBooking || !replyValue.trim()) return;
    setSmsBusy(true);
    setError(null);
    const trimmed = replyValue.trim();

    setSmsMessages((prev) => [
      ...prev,
      { sender: 'customer', text: trimmed, time: 'Just now' },
    ]);
    setSmsInput('');

    try {
      const res = await fetch('/api/notifications/sms-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingId: activeBooking.id,
          reply: trimmed,
        }),
      });
      const data = (await res.json()) as {
        confirmed: boolean;
        normalizedReply?: string;
        autoResponse: string;
      };

      setSmsMessages((prev) => [
        ...prev,
        { sender: 'shop', text: data.autoResponse, time: 'Just now' },
      ]);

      if (data.confirmed) {
        const replyText = data.normalizedReply || 'YES';
        try {
          await updateDoc(doc(db, 'bookings', activeBooking.id), {
            status: 'confirmed',
            smsConfirmed: true,
            smsReplyText: replyText,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `bookings/${activeBooking.id}`);
        }
        setActiveBooking((prev) =>
          prev
            ? {
                ...prev,
                status: 'confirmed',
                smsConfirmed: true,
                smsReplyText: replyText,
              }
            : null,
        );
        onBookingCreated();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process SMS reply.');
    } finally {
      setSmsBusy(false);
    }
  };

  const handleConfirmWorkspaceSync = async () => {
    if (!activeBooking) return;
    setSyncBusy(true);
    setError(null);
    setSyncFeedback(null);

    try {
      let token = getWorkspaceAccessToken();
      if (!token) {
        await onSignInGoogle();
        token = getWorkspaceAccessToken();
      }
      if (!token) {
        throw new Error('Google Calendar & Gmail permission token was not granted. Please sign in with Google again.');
      }

      const [calResult] = await Promise.all([
        syncBookingToGoogleCalendar(token, activeBooking),
        sendBookingEmailViaGmail(token, activeBooking),
      ]);

      try {
        await updateDoc(doc(db, 'bookings', activeBooking.id), {
          calendarEventId: calResult.eventId.slice(0, 200),
          emailSent: true,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `bookings/${activeBooking.id}`);
      }

      setCalendarLink(calResult.htmlLink);
      setActiveBooking((prev) =>
        prev ? { ...prev, calendarEventId: calResult.eventId, emailSent: true } : null,
      );
      setSyncFeedback(
        `Synced to Google Calendar and emailed dispatch to ${siteSettings.email}.`,
      );
      setWorkspaceModalOpen(false);
      onBookingCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Workspace sync failed.');
      setWorkspaceModalOpen(false);
    } finally {
      setSyncBusy(false);
    }
  };

  return (
    <section className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-[#FFB800] mb-2">
            Advance Bay Reservation · SMS Confirmed · Google Calendar Sync
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight text-balance">
            Book Service in Oshawa
          </h2>
          <p className="text-sm text-zinc-400 mt-2 max-w-2xl">
            Reserve your hoist bay in advance. You will receive an SMS confirmation prompt (reply <strong className="text-white">1</strong> or <strong className="text-white">YES</strong> to lock in), and you can sync directly to Google Calendar & notify our Oshawa dispatch email.
          </p>
        </div>

        <div className="text-xs text-zinc-400 space-y-1">
          <div className="flex items-center gap-2 text-zinc-200">
            <MapPin className="w-3.5 h-3.5 text-[#FFB800]" />
            <span>{siteSettings.address}</span>
          </div>
          <div className="flex items-center gap-2">
            <Phone className="w-3.5 h-3.5 text-[#FFB800]" />
            <a href="tel:+13657998629" className="hover:text-white tabular-nums">
              {siteSettings.phone}
            </a>
            <span>·</span>
            <span>{siteSettings.email}</span>
          </div>
        </div>
      </div>

      {/* Main 2-Column Booking Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Booking Form */}
        <div className="lg:col-span-7 bg-[#131518] border border-white/10 rounded-2xl p-6 space-y-5">
          {!user && (
            <div className="p-4 rounded-xl bg-[#0A0B0D] border border-white/12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-white">
                  Sign in with Google to Reserve & Sync Calendar
                </div>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Keeps your booking history private, enables SMS verification, and connects Google Calendar & Gmail.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void onSignInGoogle()}
                className="px-4 py-2.5 bg-white hover:bg-zinc-100 text-zinc-900 text-xs font-semibold rounded-lg inline-flex items-center gap-2.5 transition-colors whitespace-nowrap shrink-0"
              >
                <svg className="w-4 h-4" viewBox="0 0 48 48">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                Sign in with Google
              </button>
            </div>
          )}

          <form onSubmit={handleBookSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Select Service
              </label>
              <select
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-sm text-white focus:outline-none focus:border-[#FFB800]"
              >
                {SERVICES_LIST.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name} ({s.priceFrom} · {s.duration})
                  </option>
                ))}
                <option value="New Rims Installation & Balance">New Rims Installation & Balance</option>
                <option value="Used Tires / Used Winter Tires Install">Used Tires / Used Winter Tires Install</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Your Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Alex Patel"
                  className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-sm text-white focus:outline-none focus:border-[#FFB800]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Mobile Number (For SMS Confirmation) *
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="(905) 555-0194"
                  className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-sm text-white tabular-nums focus:outline-none focus:border-[#FFB800]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-sm text-white focus:outline-none focus:border-[#FFB800]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Vehicle (Year, Make, Model) *
                </label>
                <input
                  type="text"
                  required
                  value={vehicleInfo}
                  onChange={(e) => setVehicleInfo(e.target.value)}
                  placeholder="2023 Honda CR-V Touring AWD"
                  className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-sm text-white focus:outline-none focus:border-[#FFB800]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  VIN (Optional)
                </label>
                <input
                  type="text"
                  maxLength={17}
                  value={vin}
                  onChange={(e) => setVin(e.target.value.toUpperCase())}
                  placeholder="17-character VIN"
                  className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-sm text-white font-mono focus:outline-none focus:border-[#FFB800]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Tire / Rim Size (Optional)
                </label>
                <input
                  type="text"
                  value={tireSize}
                  onChange={(e) => setTireSize(e.target.value)}
                  placeholder="e.g. 225/65R17"
                  className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-sm text-white font-mono focus:outline-none focus:border-[#FFB800]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Preferred Date *
                </label>
                <input
                  type="date"
                  required
                  min={getTomorrowIso()}
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-sm text-white tabular-nums focus:outline-none focus:border-[#FFB800]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Preferred Bay Time *
                </label>
                <select
                  value={preferredTime}
                  onChange={(e) => setPreferredTime(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-sm text-white tabular-nums focus:outline-none focus:border-[#FFB800]"
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Additional Notes (On-rim vs off-rim, brake noise, wheel lock key, etc.)
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Let our Oshawa technicians know anything helpful before arrival..."
                className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-sm text-white focus:outline-none focus:border-[#FFB800]"
              />
            </div>

            {error && (
              <div className="p-3.5 rounded-xl bg-red-950/50 border border-red-500/30 text-xs text-red-200 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-5 bg-[#FFB800] hover:bg-[#E5A400] disabled:opacity-60 text-black text-sm font-semibold rounded-xl transition-colors"
            >
              {submitting ? 'Reserving Bay & Sending SMS...' : 'Reserve Service & Send SMS Confirmation'}
            </button>
          </form>
        </div>

        {/* Right: Live SMS Confirmation Thread + Google Calendar / Gmail Sync */}
        <div className="lg:col-span-5 space-y-5">
          {activeBooking ? (
            <div className="fade-in-up bg-[#131518] border border-white/10 rounded-2xl overflow-hidden">
              <div className="p-4 border-b border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <MessageSquare className="w-4 h-4 text-[#FFB800]" />
                  <div>
                    <div className="text-sm font-semibold text-white">
                      SMS Confirmation Required
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      To: {activeBooking.customerPhone} · Ref {activeBooking.confirmationCode}
                    </div>
                  </div>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    activeBooking.smsConfirmed ? 'text-emerald-400' : 'text-[#FFB800]'
                  }`}
                >
                  {activeBooking.smsConfirmed ? 'Confirmed' : 'Awaiting Reply'}
                </span>
              </div>

              {/* SMS Chat Thread */}
              <div className="p-4 space-y-3 bg-[#0A0B0D] max-h-[280px] overflow-y-auto">
                {smsMessages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex flex-col ${
                      msg.sender === 'customer' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        msg.sender === 'customer'
                          ? 'bg-[#FFB800] text-black'
                          : 'bg-[#1A1D24] text-zinc-200 border border-white/8'
                      }`}
                    >
                      {msg.text}
                    </div>
                    <span className="text-[10px] text-zinc-500 mt-1">{msg.time}</span>
                  </div>
                ))}
              </div>

              {/* Reply Controls ("1" or "YES") */}
              {!activeBooking.smsConfirmed ? (
                <div className="p-4 border-t border-white/10 space-y-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={smsBusy}
                      onClick={() => void handleSendSmsReply('1')}
                      className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg transition-colors"
                    >
                      Quick Reply: 1
                    </button>
                    <button
                      type="button"
                      disabled={smsBusy}
                      onClick={() => void handleSendSmsReply('YES')}
                      className="flex-1 py-2 px-3 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold rounded-lg transition-colors"
                    >
                      Quick Reply: YES
                    </button>
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleSendSmsReply(smsInput);
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={smsInput}
                      onChange={(e) => setSmsInput(e.target.value)}
                      placeholder='Type "1" or "YES" to confirm...'
                      className="flex-1 px-3 py-2 bg-[#0A0B0D] border border-white/12 rounded-lg text-xs text-white focus:outline-none focus:border-[#FFB800]"
                    />
                    <button
                      type="submit"
                      disabled={smsBusy || !smsInput.trim()}
                      className="px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-medium inline-flex items-center gap-1"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send
                    </button>
                  </form>
                  <p className="text-[11px] text-zinc-500">
                    {smsGatewayMode === 'twilio_live'
                      ? 'Live SMS dispatched via Twilio to your phone and Masters Tire Oshawa dispatch.'
                      : 'Interactive SMS verification active · Shop alert queued for (365) 799-8629.'}
                  </p>
                </div>
              ) : (
                <div className="p-4 border-t border-white/10 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold">
                    <CheckCircle2 className="w-4 h-4" />
                    Booking Confirmed via SMS (Replied "{activeBooking.smsReplyText}")
                  </div>

                  {!activeBooking.calendarEventId ? (
                    <button
                      type="button"
                      onClick={() => setWorkspaceModalOpen(true)}
                      className="w-full py-2.5 px-4 bg-white hover:bg-zinc-200 text-black text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <Calendar className="w-4 h-4 text-black" />
                      Sync to Google Calendar & Email Shop
                    </button>
                  ) : (
                    <div className="space-y-2 text-xs text-zinc-300">
                      <div className="flex items-center gap-2 text-emerald-300">
                        <Calendar className="w-4 h-4" />
                        <span>Synced to Google Calendar</span>
                      </div>
                      <div className="flex items-center gap-2 text-emerald-300">
                        <Mail className="w-4 h-4" />
                        <span>Confirmation emailed to {siteSettings.email}</span>
                      </div>
                      {calendarLink && (
                        <a
                          href={calendarLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-block text-[#FFB800] hover:underline font-medium"
                        >
                          Open Event in Google Calendar
                        </a>
                      )}
                    </div>
                  )}

                  {syncFeedback && (
                    <p className="text-xs text-emerald-300">{syncFeedback}</p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-[#131518] border border-white/10 rounded-2xl p-6 space-y-4">
              <h3 className="text-base font-semibold text-white">
                How Instant SMS & Calendar Confirmation Works
              </h3>
              <ol className="space-y-3 text-xs text-zinc-400">
                <li className="flex gap-3">
                  <span className="font-mono text-[#FFB800] font-semibold">01.</span>
                  <span>
                    Choose your Oshawa service, vehicle details, and preferred bay slot.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-[#FFB800] font-semibold">02.</span>
                  <span>
                    We immediately dispatch an SMS verification prompt to your mobile number and notify Masters Tire Oshawa dispatch.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-[#FFB800] font-semibold">03.</span>
                  <span>
                    Reply <strong className="text-white">1</strong> or <strong className="text-white">YES</strong> to lock in your hoist bay.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-[#FFB800] font-semibold">04.</span>
                  <span>
                    Sync the confirmed appointment to Google Calendar and email the confirmation copy to {STORE_INFO.email}.
                  </span>
                </li>
              </ol>
              <div className="pt-3 border-t border-white/10 text-xs text-zinc-400 flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#FFB800]" />
                <span>{siteSettings.hours}</span>
              </div>
            </div>
          )}

          {/* Customer's Saved Appointments */}
          {user && userBookings.length > 0 && (
            <div className="bg-[#131518] border border-white/10 rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white">
                Your Scheduled Bookings ({userBookings.length})
              </h3>
              <div className="space-y-2.5 max-h-[260px] overflow-y-auto">
                {userBookings.map((bk) => (
                  <div
                    key={bk.id}
                    className="p-3 bg-[#0A0B0D] border border-white/8 rounded-xl flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {bk.serviceType}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
                        {bk.preferredDate} · {bk.preferredTime} · {bk.vehicleInfo}
                      </div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">
                        Ref {bk.confirmationCode} ·{' '}
                        <span
                          className={
                            bk.status === 'confirmed'
                              ? 'text-emerald-400'
                              : bk.status === 'pending_sms'
                              ? 'text-amber-400'
                              : 'text-zinc-400'
                          }
                        >
                          {bk.status === 'pending_sms' ? 'Pending SMS Reply' : bk.status}
                        </span>
                      </div>
                    </div>
                    {bk.status === 'pending_sms' && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveBooking(bk);
                          setSmsMessages([
                            {
                              sender: 'shop',
                              text: `Masters Tire Oshawa: Your ${bk.serviceType} is held for ${bk.preferredDate} at ${bk.preferredTime}. Reply 1 or YES to confirm (Ref: ${bk.confirmationCode}).`,
                              time: 'Pending',
                            },
                          ]);
                        }}
                        className="px-2.5 py-1.5 bg-[#FFB800] text-black text-[11px] font-semibold rounded-lg whitespace-nowrap"
                      >
                        Confirm SMS
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mandatory User Confirmation Dialog before Google Calendar / Gmail API Mutation */}
      {workspaceModalOpen && activeBooking && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#131518] border border-white/15 rounded-2xl p-6 space-y-4">
            <h3 className="text-lg font-bold text-white">
              Confirm Google Calendar & Gmail Sync
            </h3>
            <p className="text-xs text-zinc-300 leading-relaxed">
              With your permission, this will perform two actions on your Google account:
            </p>
            <ul className="space-y-2 text-xs text-zinc-300 bg-[#0A0B0D] border border-white/10 rounded-xl p-3.5">
              <li>
                1. Create a Google Calendar event on <strong className="text-white">{activeBooking.preferredDate} at {activeBooking.preferredTime}</strong> at 312 Bloor St W, Oshawa.
              </li>
              <li>
                2. Send a booking confirmation email via Gmail to <strong className="text-white">{siteSettings.email}</strong> (CC: {activeBooking.customerEmail}).
              </li>
            </ul>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={syncBusy}
                onClick={() => setWorkspaceModalOpen(false)}
                className="px-4 py-2 bg-white/8 hover:bg-white/14 text-zinc-200 text-xs font-medium rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={syncBusy}
                onClick={() => void handleConfirmWorkspaceSync()}
                className="px-4 py-2 bg-[#FFB800] hover:bg-[#E5A400] disabled:opacity-60 text-black text-xs font-semibold rounded-lg"
              >
                {syncBusy ? 'Syncing...' : 'Confirm & Sync Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
