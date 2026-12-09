import { NextResponse } from "next/server";
import { extractDocument } from "@/lib/extraction/extract";
import { appConfig } from "@/lib/config";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const declared = Number(request.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > appConfig.maxFileBytes + 1_048_576) {
    return NextResponse.json({ error: "Ukuran berkas melebihi 10 MB." }, { status: 413 });
  }
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Pilih berkas PDF atau DOCX terlebih dahulu." }, { status: 400 });
    const result = await extractDocument(file);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Berkas tidak dapat diproses." }, { status: 400 });
  }
}
