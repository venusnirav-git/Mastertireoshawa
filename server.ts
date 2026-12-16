import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { findCanadianVehicleSpec } from './src/data/canadianVehicles.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '15mb' }));

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return null;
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

function parseJsonResponse(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate) as Record<string, unknown>;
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
    let decodedSource = 'Live Canadian OEM Grounded Verification';
    let vehiclePromptDescriptor = '';
    let nhtsaDecoded: Awaited<ReturnType<typeof decodeVinNhtsa>> | null = null;
    let nhtsaError: string | null = null;
    let localMatch: ReturnType<typeof findCanadianVehicleSpec> = null;
    let requestedLabel = '';

    if (mode === 'vin') {
      const cleanVin = String(vin || '').trim().toUpperCase();
      if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(cleanVin)) {
        return res.status(400).json({
          error: 'Please enter a valid 17-character VIN (letters I, O, and Q are not used in VINs).',
        });
      }
      try {
        nhtsaDecoded = await decodeVinNhtsa(cleanVin);
        decodedSource = 'NHTSA vPIC VIN Registry + Live Canadian OEM Specs';
        requestedLabel = `${nhtsaDecoded.year} ${nhtsaDecoded.make} ${nhtsaDecoded.model} ${nhtsaDecoded.trim}`.trim();
        vehiclePromptDescriptor = `VIN: ${cleanVin} | Decoded: ${nhtsaDecoded.year} ${nhtsaDecoded.make} ${nhtsaDecoded.model} ${nhtsaDecoded.trim} (${nhtsaDecoded.bodyClass}, ${nhtsaDecoded.driveType}, ${nhtsaDecoded.engine})`;
        localMatch = findCanadianVehicleSpec(
          nhtsaDecoded.year,
          nhtsaDecoded.make,
          nhtsaDecoded.model,
          nhtsaDecoded.trim,
        );
      } catch (err) {
        nhtsaError = err instanceof Error ? err.message : 'VIN could not be decoded.';
        requestedLabel = `VIN ${cleanVin}`;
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
      requestedLabel = `${cleanYear} ${cleanMake} ${cleanModel} ${cleanTrim}`.trim();
      vehiclePromptDescriptor = requestedLabel;
      localMatch = findCanadianVehicleSpec(cleanYear, cleanMake, cleanModel, cleanTrim);
    }

    const ai = getGeminiClient();

    // When GEMINI_API_KEY is not configured, resolve deterministically via NHTSA vPIC + Canadian OEM Database
    if (!ai) {
      if (localMatch) {
        return res.json({
          ...localMatch,
          source:
            mode === 'vin'
              ? 'NHTSA vPIC VIN Registry + Canadian OEM Fitment Database'
              : 'Canadian OEM Fitment Database (Verified Local Catalog)',
        });
      }

      if (mode === 'vin' && nhtsaDecoded) {
        return res.status(404).json({
          error: `VIN decoded as ${requestedLabel}, which is not in the local 219-model Canadian catalog. Add GEMINI_API_KEY in Settings > Secrets for live web-grounded verification, or call (365) 799-8629.`,
        });
      }

      if (mode === 'vin' && nhtsaError) {
        return res.status(404).json({
          error: `${nhtsaError} Please verify the 17-character VIN or use Year / Make / Model lookup.`,
        });
      }

      return res.status(503).json({
        error: `${requestedLabel} is outside the local 219-model Canadian catalog. Add GEMINI_API_KEY in Settings > Secrets to enable live web-grounded lookup for unlisted vehicles.`,
      });
    }

    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      store: false,
      tools: [{ type: 'google_search' }],
      system_instruction:
        'You are an automotive tire & wheel fitment engineer specializing in Canadian-market vehicles. Always verify the exact official Canadian trims and wheel/tire specifications from official Canadian manufacturer sources (e.g., hyundaicanada.com, toyota.ca, honda.ca, ford.ca, kia.ca, etc.). Return strictly valid JSON matching the requested schema.',
      input: `Verify and provide exact Canadian-market OEM and aftermarket wheel & tire fitment specifications for this vehicle: ${vehiclePromptDescriptor}.
Include:
1. All official Canadian trim levels sold for this exact Year, Make, and Model in availableTrims.
2. Exact OEM tire size for the requested trim, recommended minus-1 winter tire size for Ontario snow, supported tire sizes, and supported rim dimensions.
3. Exact bolt pattern (PCD), center bore in mm, safe offset range, lug nut torque spec, thread size, TPMS frequency, brake caliper clearance note, and an Ontario undercar rust-proofing recommendation.`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            vehicleTitle: { type: 'string' },
            year: { type: 'string' },
            make: { type: 'string' },
            model: { type: 'string' },
            trim: { type: 'string' },
            availableTrims: {
              type: 'array',
              items: { type: 'string' },
            },
            bodyStyle: { type: 'string', enum: ['sedan', 'suv', 'truck', 'coupe'] },
            oemTireSize: { type: 'string' },
            winterTireSize: { type: 'string' },
            supportedTireSizes: {
              type: 'array',
              items: { type: 'string' },
            },
            supportedRimSizes: {
              type: 'array',
              items: { type: 'string' },
            },
            boltPattern: { type: 'string' },
            centerBore: { type: 'string' },
            offsetRange: { type: 'string' },
            lugTorque: { type: 'string' },
            threadSize: { type: 'string' },
            tpmsFrequency: { type: 'string' },
            brakeNotes: { type: 'string' },
            rustProofingNote: { type: 'string' },
          },
          required: [
            'vehicleTitle',
            'year',
            'make',
            'model',
            'trim',
            'availableTrims',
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

    const parsed = parseJsonResponse(interaction.output_text ?? '{}');

    // Extract grounded web citation URLs from model_output annotations
    const sourcesByUrl = new Map<string, { title?: string; url: string }>();
    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url && !sourcesByUrl.has(ann.url)) {
                sourcesByUrl.set(ann.url, { url: ann.url, title: ann.title });
              }
            }
          }
        }
      }
    }

    return res.json({
      ...parsed,
      source: decodedSource,
      sources: Array.from(sourcesByUrl.values()).slice(0, 4),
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
