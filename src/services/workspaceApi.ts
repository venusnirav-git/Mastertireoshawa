import { STORE_INFO } from '../data/seedData';
import type { ServiceBooking } from '../types';

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function parseAppointmentIsoRange(dateStr: string, timeStr: string): {
  startIso: string;
  endIso: string;
} {
  // Parse "YYYY-MM-DD" and "09:30 AM" / "14:00"
  const [year, month, day] = dateStr.split('-').map(Number);
  let hours = 10;
  let minutes = 0;
  const match = timeStr.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (match) {
    hours = Number(match[1]);
    minutes = Number(match[2]);
    const meridiem = match[3]?.toUpperCase();
    if (meridiem === 'PM' && hours < 12) hours += 12;
    if (meridiem === 'AM' && hours === 12) hours = 0;
  }
  const start = new Date(year || 2026, (month || 1) - 1, day || 1, hours, minutes, 0);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}

export async function syncBookingToGoogleCalendar(
  accessToken: string,
  booking: ServiceBooking,
): Promise<{ eventId: string; htmlLink: string }> {
  const { startIso, endIso } = parseAppointmentIsoRange(
    booking.preferredDate,
    booking.preferredTime,
  );

  const eventBody = {
    summary: `Masters Tire Oshawa — ${booking.serviceType}`,
    location: STORE_INFO.address,
    description: [
      `Service: ${booking.serviceType}`,
      `Vehicle: ${booking.vehicleInfo}${booking.vin ? ` (VIN: ${booking.vin})` : ''}`,
      booking.tireSize ? `Tire/Rim Size: ${booking.tireSize}` : '',
      `Customer: ${booking.customerName} · ${booking.customerPhone}`,
      `SMS Status: ${booking.smsConfirmed ? `Confirmed (Replied "${booking.smsReplyText}")` : 'Pending SMS Confirmation'}`,
      `Confirmation Ref: ${booking.confirmationCode}`,
      booking.notes ? `Notes: ${booking.notes}` : '',
      `Shop Contact: ${STORE_INFO.phone} | ${STORE_INFO.email}`,
    ]
      .filter(Boolean)
      .join('\n'),
    start: {
      dateTime: startIso,
      timeZone: 'America/Toronto',
    },
    end: {
      dateTime: endIso,
      timeZone: 'America/Toronto',
    },
    attendees: [
      { email: STORE_INFO.email, displayName: 'Masters Tire Oshawa Service Desk' },
      ...(booking.customerEmail ? [{ email: booking.customerEmail, displayName: booking.customerName }] : []),
    ],
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'popup', minutes: 60 },
        { method: 'email', minutes: 1440 },
      ],
    },
  };

  const res = await fetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=all',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(eventBody),
    },
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google Calendar sync failed (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { id: string; htmlLink?: string };
  return {
    eventId: data.id,
    htmlLink: data.htmlLink || 'https://calendar.google.com',
  };
}

export async function sendBookingEmailViaGmail(
  accessToken: string,
  booking: ServiceBooking,
): Promise<{ messageId: string }> {
  const subject = `[Masters Tire Oshawa] Service Booking ${booking.smsConfirmed ? 'CONFIRMED' : 'REQUEST'} — ${booking.serviceType} (${booking.preferredDate})`;
  const bodyLines = [
    `Masters Tire Oshawa — Service Appointment Dispatch`,
    `Location: ${STORE_INFO.address} | Tel: ${STORE_INFO.phone}`,
    ``,
    `Status: ${booking.smsConfirmed ? `CONFIRMED VIA SMS ("${booking.smsReplyText}")` : 'Pending Customer SMS Confirmation'}`,
    `Reference Code: ${booking.confirmationCode}`,
    `Service: ${booking.serviceType}`,
    `Date & Time: ${booking.preferredDate} at ${booking.preferredTime}`,
    `Customer: ${booking.customerName}`,
    `Phone: ${booking.customerPhone}`,
    `Email: ${booking.customerEmail}`,
    `Vehicle: ${booking.vehicleInfo}`,
    booking.vin ? `VIN: ${booking.vin}` : null,
    booking.tireSize ? `Tire/Rim Size: ${booking.tireSize}` : null,
    booking.notes ? `Notes: ${booking.notes}` : null,
  ]
    .filter((line) => line !== null)
    .join('\r\n');

  const rawEmail = [
    `To: ${STORE_INFO.email}`,
    booking.customerEmail ? `Cc: ${booking.customerEmail}` : '',
    `Subject: ${subject}`,
    `Content-Type: text/plain; charset="UTF-8"`,
    ``,
    bodyLines,
  ]
    .filter(Boolean)
    .join('\r\n');

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      raw: toBase64Url(rawEmail),
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gmail dispatch failed (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { id: string };
  return { messageId: data.id };
}
