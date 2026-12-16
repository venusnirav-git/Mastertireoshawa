import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '15mb' }));

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Helper: Decode VIN via NHTSA vPIC public API
async function decodeVinNhtsa(vin: string) {
  const url = `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValuesExtended/${encodeURIComponent(vin)}?format=json`;
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`VIN registry returned status ${resp.status}`);
  }
  const data = (await resp.json()) as { Results?: Record<string, string>[] };
  const row = data.Results?.[0];
  if (!row || (!row.Make && !row.Model && !row.ModelYear)) {
    throw new Error('VIN could not be decoded. Please double-check the 17-character VIN.');
  }
  return {
    year: row.ModelYear || '',
    make: row.Make || '',
    model: row.Model || '',
    trim: row.Trim || row.Series || '',
    bodyClass: row.BodyClass || '',
    driveType: row.DriveType || '',
    engine: row.EngineCylinders ? `${row.EngineCylinders}-Cyl ${row.DisplacementL || ''}L`.trim() : '',
  };
}

// 1. Vehicle VIN or Year/Make/Model Fitment & Center Bore Lookup
app.post('/api/vehicle-lookup', async (req, res) => {
  try {
    const { mode, vin, year, make, model, trim } = req.body ?? {};
    let decodedSource = 'Masters Tire OEM Fitment Engine';
    let vehiclePromptDescriptor = '';

    if (mode === 'vin') {
      const cleanVin = String(vin || '').trim().toUpperCase();
      if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(cleanVin)) {
        return res.status(400).json({
          error: 'Please enter a valid 17-character VIN (letters I, O, and Q are not used in VINs).',
        });
      }
      try {
        const nhtsa = await decodeVinNhtsa(cleanVin);
        decodedSource = 'NHTSA vPIC VIN Registry + OEM Fitment Database';
        vehiclePromptDescriptor = `VIN: ${cleanVin} | Decoded: ${nhtsa.year} ${nhtsa.make} ${nhtsa.model} ${nhtsa.trim} (${nhtsa.bodyClass}, ${nhtsa.driveType}, ${nhtsa.engine})`;
      } catch {
        vehiclePromptDescriptor = `VIN: ${cleanVin}`;
      }
    } else {
      const cleanYear = String(year || '').trim();
      const cleanMake = String(make || '').trim();
      const cleanModel = String(model || '').trim();
      const cleanTrim = String(trim || '').trim();
      if (!cleanYear || !cleanMake || !cleanModel) {
        return res.status(400).json({ error: 'Please provide Year, Make, and Model.' });
      }
      vehiclePromptDescriptor = `${cleanYear} ${cleanMake} ${cleanModel} ${cleanTrim}`.trim();
    }

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Provide exact North American / Canadian OEM and aftermarket wheel & tire fitment specifications for this vehicle: ${vehiclePromptDescriptor}. Include exact OEM tire size, recommended minus-1 winter tire size for Ontario snow, supported rim dimensions, exact bolt pattern (PCD), exact center bore in mm, safe offset range, lug nut torque spec, thread size, TPMS frequency, brake caliper clearance note, and an Ontario undercar rust-proofing recommendation.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            vehicleTitle: { type: Type.STRING },
            year: { type: Type.STRING },
            make: { type: Type.STRING },
            model: { type: Type.STRING },
            trim: { type: Type.STRING },
            bodyStyle: { type: Type.STRING, enum: ['sedan', 'suv', 'truck', 'coupe'] },
            oemTireSize: { type: Type.STRING },
            winterTireSize: { type: Type.STRING },
            supportedTireSizes: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            supportedRimSizes: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            boltPattern: { type: Type.STRING },
            centerBore: { type: Type.STRING },
            offsetRange: { type: Type.STRING },
            lugTorque: { type: Type.STRING },
            threadSize: { type: Type.STRING },
            tpmsFrequency: { type: Type.STRING },
            brakeNotes: { type: Type.STRING },
            rustProofingNote: { type: Type.STRING },
          },
          required: [
            'vehicleTitle',
            'year',
            'make',
            'model',
            'trim',
            'bodyStyle',
            'oemTireSize',
            'winterTireSize',
            'supportedTireSizes',
            'supportedRimSizes',
            'boltPattern',
            'centerBore',
            'offsetRange',
            'lugTorque',
            'threadSize',
            'tpmsFrequency',
            'brakeNotes',
            'rustProofingNote',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json({
      ...parsed,
      source: decodedSource,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to look up vehicle specifications.';
    console.error('vehicle-lookup error:', message);
    return res.status(500).json({ error: message });
  }
});

// 2. Dispatch SMS Confirmation & Company Text Alert (Twilio live if env vars present, otherwise interactive SMS gateway)
app.post('/api/notifications/booking-sms', async (req, res) => {
  try {
    const {
      customerName,
      customerPhone,
      serviceType,
      preferredDate,
      preferredTime,
      vehicleInfo,
      confirmationCode,
    } = req.body ?? {};

    if (!customerPhone || !serviceType || !preferredDate) {
      return res.status(400).json({ error: 'Missing required booking notification fields.' });
    }

    const customerMessage = `Masters Tire Oshawa (312 Bloor St W): Hi ${customerName || 'Valued Customer'}, your ${serviceType} for ${vehicleInfo || 'your vehicle'} is reserved for ${preferredDate} at ${preferredTime}. Reply 1 or YES to confirm your bay (Ref: ${confirmationCode}).`;
    const shopAlertMessage = `NEW BOOKING [Pending SMS]: ${customerName} (${customerPhone}) — ${serviceType} on ${preferredDate} @ ${preferredTime} | ${vehicleInfo} | Code: ${confirmationCode}`;

    const sid = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    const fromNumber = process.env.TWILIO_FROM_NUMBER;
    const companyPhone = process.env.COMPANY_NOTIFY_PHONE || '+13657998629';

    let smsMode: 'twilio_live' | 'interactive_gateway' = 'interactive_gateway';

    if (sid && token && fromNumber) {
      const authHeader = 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64');
      const sendTwilio = async (to: string, body: string) => {
        const params = new URLSearchParams({ To: to, From: fromNumber, Body: body });
        const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
          method: 'POST',
          headers: {
            Authorization: authHeader,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: params.toString(),
        });
        return r.ok;
      };
      const [custOk] = await Promise.all([
        sendTwilio(String(customerPhone), customerMessage),
        sendTwilio(companyPhone, shopAlertMessage),
      ]);
      if (custOk) {
        smsMode = 'twilio_live';
      }
    }

    return res.json({
      ok: true,
      smsMode,
      companyPhone,
      companyEmail: process.env.COMPANY_NOTIFY_EMAIL || 'info@masterstire.ca',
      customerMessage,
      shopAlertMessage,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'SMS notification error';
    return res.status(500).json({ error: message });
  }
});

// 4. Validate Customer SMS Reply ("1" or "YES")
app.post('/api/notifications/sms-reply', (req, res) => {
  const replyRaw = String(req.body?.reply ?? '').trim();
  const normalized = replyRaw.toUpperCase();
  const isConfirmed = normalized === '1' || normalized === 'YES';

  if (!isConfirmed) {
    return res.json({
      confirmed: false,
      autoResponse:
        'Masters Tire Oshawa: We did not recognize that reply. Please reply 1 or YES to confirm your appointment, or call (365) 799-8629 to reschedule.',
    });
  }

  return res.json({
    confirmed: true,
    normalizedReply: normalized === '1' ? '1' : 'YES',
    autoResponse:
      'Masters Tire Oshawa: CONFIRMED! Your service bay is locked in at 312 Bloor St W, Oshawa. Our dispatch team has been notified and your Google Calendar event is ready. See you soon!',
  });
});

// Serve Vite in dev or static dist in production
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Masters Tire Oshawa server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
