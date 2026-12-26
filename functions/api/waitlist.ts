interface WaitlistEnv {
  RESEND_API_KEY?: string;
  RESEND_AUDIENCE_ID?: string;
}

interface WaitlistContext {
  request: Request;
  env?: WaitlistEnv;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function jsonResponse(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

async function extractEmail(request: Request): Promise<{ email?: string; parseError?: boolean }> {
  const contentType = (request.headers.get('content-type') || '').toLowerCase();

  if (contentType.includes('application/json')) {
    try {
      const payload = (await request.json()) as { email?: unknown } | null;
      if (payload && typeof payload === 'object' && typeof payload.email === 'string') {
        return { email: payload.email };
      }
      return { email: '' };
    } catch {
      return { parseError: true };
    }
  }

  if (contentType.includes('application/x-www-form-urlencoded')) {
    try {
      const text = await request.text();
      const params = new URLSearchParams(text);
      return { email: params.get('email') || '' };
    } catch {
      return { parseError: true };
    }
  }

  if (contentType.includes('multipart/form-data')) {
    try {
      const formData = await request.formData();
      const value = formData.get('email');
      return { email: typeof value === 'string' ? value : '' };
    } catch {
      return { parseError: true };
    }
  }

  return { email: '' };
}

export async function onRequestPost(context: WaitlistContext): Promise<Response> {
  const { request, env } = context;
  const extracted = await extractEmail(request);

  if (extracted.parseError) {
    return jsonResponse({ ok: false, error: 'Invalid request body.' }, 400);
  }

  const email = (extracted.email || '').trim();
  if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return jsonResponse({ ok: false, error: 'Please enter a valid email address.' }, 400);
  }

  const apiKey = typeof env?.RESEND_API_KEY === 'string' ? env.RESEND_API_KEY.trim() : '';
  const audienceId = typeof env?.RESEND_AUDIENCE_ID === 'string' ? env.RESEND_AUDIENCE_ID.trim() : '';

  if (!apiKey || !audienceId) {
    return jsonResponse({ ok: false, error: 'Waitlist is not configured right now.' }, 503);
  }

  try {
    const upstream = await fetch(
      `https://api.resend.com/audiences/${encodeURIComponent(audienceId)}/contacts`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      }
    );

    if (!upstream.ok) {
      return jsonResponse(
        { ok: false, error: 'Could not complete signup right now. Please try again.' },
        503
      );
    }

    return jsonResponse({ ok: true }, 200);
  } catch {
    return jsonResponse(
      { ok: false, error: 'Could not reach the waitlist service. Please try again.' },
      503
    );
  }
}
