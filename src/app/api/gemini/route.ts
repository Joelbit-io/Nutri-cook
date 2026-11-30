import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { prompt, contents, generationConfig } = body;
    const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: { message: "API key not configured." } },
        { status: 500 }
      );
    }

    // Using v1beta endpoint for gemini-2.5-flash
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

    const finalContents = contents || (prompt ? [{ parts: [{ text: prompt }] }] : []);

    const payload: any = {
      contents: finalContents,
    };

    if (generationConfig) {
      payload.generationConfig = {
        temperature: generationConfig.temperature,
        max_output_tokens: generationConfig.max_output_tokens || generationConfig.maxOutputTokens,
      };
      const mime = generationConfig.response_mime_type || generationConfig.responseMimeType;
      if (mime) {
        payload.generationConfig.response_mime_type = mime;
      }
    } else {
      payload.generationConfig = {
        temperature: 0.3,
        max_output_tokens: 8000,
        response_mime_type: "application/json"
      };
    }

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorData = await response.json();
      return NextResponse.json(errorData, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error: any) {
    return NextResponse.json(
      { error: { message: error.message || "Internal server error" } },
      { status: 500 }
    );
  }
}
