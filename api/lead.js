
/**
 * KAIA HOMES PLUS NAIC
 * Vercel API — api/lead.js
 *
 * Secure server-side connection to
 * Google Apps Script and Google Sheets.
 *
 * Required Vercel environment variables:
 * KAIA_APPS_SCRIPT_URL
 * KAIA_API_SECRET
 */

module.exports = async function handler(req, res) {

  res.setHeader('Cache-Control', 'no-store');

  // Accept POST requests only.
  if (req.method !== 'POST') {
    return res.status(405).json({
      ok: false,
      error: 'Method not allowed.'
    });
  }

  // Read private settings from Vercel.
  const scriptUrl = process.env.KAIA_APPS_SCRIPT_URL;
  const apiSecret = process.env.KAIA_API_SECRET;

  if (!scriptUrl || !apiSecret) {
    return res.status(503).json({
      ok: false,
      error: 'Backend is not configured yet.'
    });
  }

  try {

    // Limit request size.
    const contentLength = Number(
      req.headers['content-length'] || 0
    );

    if (contentLength > 10000) {
      return res.status(413).json({
        ok: false,
        error: 'Request is too large.'
      });
    }

    // Parse incoming form data.
    let input = req.body;

    if (typeof input === 'string') {
      input = JSON.parse(input);
    }

    if (
      !input ||
      typeof input !== 'object' ||
      Array.isArray(input)
    ) {
      return res.status(400).json({
        ok: false,
        error: 'Invalid form data.'
      });
    }

    // Only allow expected lead fields.
    const lead = {
      name: String(input.name || '').trim(),
      mobile: String(input.mobile || '').trim(),
      email: String(input.email || '').trim(),
      topic: String(input.topic || '').trim(),
      budget: String(input.budget || '').trim(),
      timeframe: String(input.timeframe || '').trim(),
      financing: String(input.financing || '').trim(),
      viewingDate: String(input.viewingDate || '').trim(),
      viewingTime: String(input.viewingTime || '').trim(),
      message: String(input.message || '').trim(),
      campaign: String(input.campaign || '').trim(),
      consent: input.consent === true,
      sms: input.sms === true,
      website: String(input.website || '')
    };

    // Basic input validation.
    if (lead.name.length < 3) {
      return res.status(400).json({
        ok: false,
        error: 'Please enter your full name.'
      });
    }

    if (!/^09\d{9}$/.test(lead.mobile)) {
      return res.status(400).json({
        ok: false,
        error: 'Enter a valid 11-digit PH mobile number.'
      });
    }

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)
    ) {
      return res.status(400).json({
        ok: false,
        error: 'Enter a valid email address.'
      });
    }

    if (!lead.topic || !lead.consent) {
      return res.status(400).json({
        ok: false,
        error: 'Inquiry type and consent are required.'
      });
    }

    // Forward the inquiry securely to Apps Script.
    const response = await fetch(scriptUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        action: 'submitLead',
        secret: apiSecret,
        lead: lead
      })
    });

    if (!response.ok) {
      throw new Error(
        'Apps Script returned HTTP ' + response.status
      );
    }

    const contentType =
      response.headers.get('content-type') || '';

    if (!contentType.includes('json')) {
      throw new Error(
        'Apps Script did not return JSON.'
      );
    }

    const result = await response.json();

    if (!result || result.ok !== true) {
      return res.status(400).json({
        ok: false,
        error:
          result && result.error
            ? String(result.error).slice(0, 200)
            : 'Unable to save inquiry.'
      });
    }

    return res.status(200).json({
      ok: true,
      reference: result.reference || ''
    });

  } catch (error) {

    console.error(
      'Kaia API error:',
      error.message
    );

    return res.status(502).json({
      ok: false,
      error:
        'Unable to connect to the inquiry service. Please try again.'
    });

  }

};
