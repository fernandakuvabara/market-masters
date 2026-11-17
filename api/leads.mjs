export async function POST(request) {
  const webhook = process.env.MAKE_WEBHOOK_URL;
  if (!webhook) return new Response(null, { status: 503 });

  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.split(";")[0].trim().toLowerCase() !== "application/x-www-form-urlencoded") {
    return new Response(null, { status: 415 });
  }

  try {
    const result = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": contentType },
      body: await request.text(),
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });

    await result.body?.cancel();
    return new Response(null, { status: result.ok ? 204 : 502 });
  } catch {
    return new Response(null, { status: 502 });
  }
}
