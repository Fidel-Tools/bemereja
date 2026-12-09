import type { ExportFormat } from "./types";

let cachedLogoPromise: Promise<HTMLImageElement | null> | null = null;

function loadBrandLogo(): Promise<HTMLImageElement | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (cachedLogoPromise) return cachedLogoPromise;

  cachedLogoPromise = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = "/brand/bemereja-logo.png";
  });
  return cachedLogoPromise;
}

export function downloadCsv({
  filename,
  headers,
  rows,
}: {
  filename: string;
  headers: (string | number)[];
  rows: (string | number | null | undefined)[][];
}) {
  const escapeCell = (cell: string | number | null | undefined) => {
    if (cell === null || cell === undefined) return "";
    const str = String(cell);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [headers.map(escapeCell).join(",")];
  for (const row of rows) {
    lines.push(row.map(escapeCell).join(","));
  }

  const blob = new Blob([`${lines.join("\n")}\n`], {
    type: "text/csv;charset=utf-8",
  });
  triggerDownload(blob, filename);
}

interface BrandedFrameOptions {
  chartCanvas: HTMLCanvasElement;
  logoImg: HTMLImageElement | null;
  format: ExportFormat;
  title: string;
  subtitle: string;
  kickerText?: string;
  sourceText: string;
  brandUrl?: string;
}

export function composeBrandedFrame(
  outCanvas: HTMLCanvasElement,
  {
    chartCanvas,
    logoImg,
    format,
    title,
    subtitle,
    kickerText = "",
    sourceText,
    brandUrl = "በመረጃ · Ethiopia in Data",
  }: BrandedFrameOptions
) {
  const width = outCanvas.width;
  const height = outCanvas.height;
  const ctx = outCanvas.getContext("2d")!;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  if (format === "portrait-4-5") {
    const s = width / 1200;
    const pad = Math.round(64 * s);
    const contentW = width - pad * 2;

    // Top ocean-navy bar
    ctx.fillStyle = "#144b6e";
    ctx.fillRect(0, 0, width, Math.max(4, Math.round(10 * s)));

    // Header: logo + subtitle
    let headerBottom = Math.round(92 * s);
    if (logoImg && logoImg.width > 0) {
      const logoH = Math.round(42 * s);
      const logoW = Math.round((logoImg.width / logoImg.height) * logoH);
      ctx.drawImage(logoImg, pad, Math.round(44 * s), logoW, logoH);

      ctx.fillStyle = "#4e6a7e";
      ctx.font = `600 ${Math.round(22 * s)}px Newsreader, Georgia, serif`;
      ctx.textBaseline = "middle";
      ctx.fillText("Ethiopia in Data", pad + logoW + Math.round(16 * s), Math.round(67 * s));
      headerBottom = Math.round(44 * s) + logoH;
    } else {
      ctx.fillStyle = "#144b6e";
      ctx.font = `700 ${Math.round(28 * s)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
      ctx.fillText("በመረጃ · Ethiopia in Data", pad, Math.round(76 * s));
    }

    // Serif Headline
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#0c2638";
    ctx.font = `600 ${Math.round(44 * s)}px Newsreader, Georgia, serif`;
    let y = drawWrappedText(
      ctx,
      title,
      pad,
      headerBottom + Math.round(58 * s),
      contentW,
      Math.round(54 * s)
    );

    // Subtitle
    ctx.fillStyle = "#4e6a7e";
    ctx.font = `500 ${Math.round(22 * s)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
    y = drawWrappedText(
      ctx,
      subtitle,
      pad,
      y + Math.round(12 * s),
      contentW,
      Math.round(30 * s)
    );

    // Kicker pill
    if (kickerText) {
      const pillY = y + Math.round(14 * s);
      ctx.font = `700 ${Math.round(21 * s)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
      const kw = ctx.measureText(kickerText).width;
      const pillW = Math.min(contentW, kw + Math.round(32 * s));
      const pillH = Math.round(42 * s);

      ctx.fillStyle = "#dff2fe";
      ctx.beginPath();
      ctx.roundRect(pad, pillY, pillW, pillH, Math.round(21 * s));
      ctx.fill();

      ctx.fillStyle = "#144b6e";
      ctx.fillText(kickerText, pad + Math.round(16 * s), pillY + Math.round(28 * s));
      y = pillY + pillH;
    }

    // Divider above chart
    const chartTop = y + Math.round(28 * s);
    const footerTop = height - Math.round(92 * s);
    ctx.strokeStyle = "#d4e4f0";
    ctx.lineWidth = Math.max(1, Math.round(1.5 * s));
    ctx.beginPath();
    ctx.moveTo(pad, chartTop);
    ctx.lineTo(width - pad, chartTop);
    ctx.stroke();

    // Chart canvas in full width
    const availW = contentW;
    const availH = Math.max(200, footerTop - chartTop - Math.round(28 * s));
    const srcW = chartCanvas.width || 1;
    const srcH = chartCanvas.height || 1;
    const scale = Math.min(availW / srcW, availH / srcH);
    const drawW = srcW * scale;
    const drawH = srcH * scale;
    const drawX = pad + (availW - drawW) / 2;
    const drawY = chartTop + Math.round(16 * s) + (availH - drawH) / 2;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(chartCanvas, drawX, drawY, drawW, drawH);

    // Footer divider & credits
    ctx.strokeStyle = "#d4e4f0";
    ctx.beginPath();
    ctx.moveTo(pad, footerTop);
    ctx.lineTo(width - pad, footerTop);
    ctx.stroke();

    ctx.fillStyle = "#4e6a7e";
    ctx.font = `500 ${Math.round(18 * s)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
    ctx.fillText(sourceText, pad, height - Math.round(44 * s));

    ctx.fillStyle = "#144b6e";
    ctx.font = `700 ${Math.round(18 * s)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
    ctx.textAlign = "right";
    ctx.fillText(brandUrl, width - pad, height - Math.round(44 * s));
    ctx.textAlign = "left";
    return;
  }

  // Landscape 16:9 editorial layout
  const s = width / 1920;
  const pad = Math.round(64 * s);
  const leftW = Math.round(580 * s);

  ctx.fillStyle = "#144b6e";
  ctx.fillRect(0, 0, width, Math.max(4, Math.round(9 * s)));

  let titleStartY = Math.round(150 * s);
  if (logoImg && logoImg.width > 0) {
    const logoH = Math.round(44 * s);
    const logoW = Math.round((logoImg.width / logoImg.height) * logoH);
    ctx.drawImage(logoImg, pad, Math.round(52 * s), logoW, logoH);

    ctx.fillStyle = "#4e6a7e";
    ctx.font = `600 ${Math.round(22 * s)}px Newsreader, Georgia, serif`;
    ctx.fillText("Ethiopia in Data", pad + logoW + Math.round(14 * s), Math.round(82 * s));
    titleStartY = Math.round(162 * s);
  } else {
    ctx.fillStyle = "#144b6e";
    ctx.font = `700 ${Math.round(20 * s)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
    ctx.fillText("በመረጃ · ETHIOPIA IN DATA", pad, Math.round(76 * s));
  }

  ctx.fillStyle = "#0c2638";
  ctx.font = `600 ${Math.round(44 * s)}px Newsreader, Georgia, serif`;
  let y = drawWrappedText(ctx, title, pad, titleStartY, leftW, Math.round(54 * s));

  ctx.fillStyle = "#4e6a7e";
  ctx.font = `500 ${Math.round(22 * s)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
  y = drawWrappedText(ctx, subtitle, pad, y + Math.round(16 * s), leftW, Math.round(30 * s));

  if (kickerText) {
    const pillY = Math.min(height - Math.round(160 * s), y + Math.round(28 * s));
    ctx.font = `700 ${Math.round(21 * s)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
    const kw = ctx.measureText(kickerText).width;
    const pillW = Math.min(leftW, kw + Math.round(30 * s));
    const pillH = Math.round(44 * s);

    ctx.fillStyle = "#dff2fe";
    ctx.beginPath();
    ctx.roundRect(pad, pillY, pillW, pillH, Math.round(22 * s));
    ctx.fill();

    ctx.fillStyle = "#144b6e";
    ctx.fillText(kickerText, pad + Math.round(15 * s), pillY + Math.round(29 * s));
  }

  ctx.fillStyle = "#4e6a7e";
  ctx.font = `500 ${Math.round(18 * s)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
  ctx.fillText(sourceText, pad, height - Math.round(82 * s));

  ctx.fillStyle = "#144b6e";
  ctx.font = `700 ${Math.round(18 * s)}px 'Plus Jakarta Sans', system-ui, sans-serif`;
  ctx.fillText(brandUrl, pad, height - Math.round(50 * s));

  const splitX = pad + leftW + Math.round(44 * s);
  ctx.strokeStyle = "#d4e4f0";
  ctx.lineWidth = Math.max(1, Math.round(1.5 * s));
  ctx.beginPath();
  ctx.moveTo(splitX, Math.round(52 * s));
  ctx.lineTo(splitX, height - Math.round(52 * s));
  ctx.stroke();

  const chartX = splitX + Math.round(36 * s);
  const chartY = Math.round(52 * s);
  const availW = width - chartX - pad;
  const availH = height - Math.round(104 * s);

  const srcW = chartCanvas.width || 1;
  const srcH = chartCanvas.height || 1;
  const scale = Math.min(availW / srcW, availH / srcH);
  const drawW = srcW * scale;
  const drawH = srcH * scale;
  const drawX = chartX + (availW - drawW) / 2;
  const drawY = chartY + (availH - drawH) / 2;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(chartCanvas, drawX, drawY, drawW, drawH);
}

export async function downloadBrandedPng({
  chartCanvas,
  format = "portrait-4-5",
  title,
  subtitle,
  kickerText = "",
  sourceText,
  brandUrl = "በመረጃ · Ethiopia in Data",
  filename = "bemereja-chart.png",
}: {
  chartCanvas: HTMLCanvasElement;
  format?: ExportFormat;
  title: string;
  subtitle: string;
  kickerText?: string;
  sourceText: string;
  brandUrl?: string;
  filename?: string;
}) {
  const logoImg = await loadBrandLogo();
  const out = document.createElement("canvas");
  if (format === "portrait-4-5") {
    out.width = 1200;
    out.height = 1500;
  } else {
    out.width = 1920;
    out.height = 1080;
  }

  composeBrandedFrame(out, {
    chartCanvas,
    logoImg,
    format,
    title,
    subtitle,
    kickerText,
    sourceText,
    brandUrl,
  });

  out.toBlob((blob) => {
    if (blob) triggerDownload(blob, filename);
  }, "image/png");
}

export function pickSupportedVideoMime(): { mime: string; ext: string } | null {
  if (typeof MediaRecorder === "undefined") return null;
  const candidates = [
    { mime: "video/mp4;codecs=avc1.42E01E", ext: "mp4" },
    { mime: "video/mp4", ext: "mp4" },
    { mime: "video/webm;codecs=vp9", ext: "webm" },
    { mime: "video/webm;codecs=vp8", ext: "webm" },
    { mime: "video/webm", ext: "webm" },
  ];
  for (const item of candidates) {
    if (MediaRecorder.isTypeSupported(item.mime)) {
      return item;
    }
  }
  return null;
}

export async function recordBrandedVideo({
  renderChartFrame,
  format = "portrait-4-5",
  title,
  subtitle,
  getKickerForProgress,
  sourceText,
  brandUrl = "በመረጃ · Ethiopia in Data",
  filenameBase = "bemereja-chart",
  durationMs = 4200,
  holdStartMs = 350,
  holdEndMs = 1350,
  fps = 30,
  onProgress,
}: {
  renderChartFrame: (progress: number) => HTMLCanvasElement;
  format?: ExportFormat;
  title: string;
  subtitle: string;
  getKickerForProgress?: (progress: number) => string;
  sourceText: string;
  brandUrl?: string;
  filenameBase?: string;
  durationMs?: number;
  holdStartMs?: number;
  holdEndMs?: number;
  fps?: number;
  onProgress?: (p: number) => void;
}) {
  const logoImg = await loadBrandLogo();
  const out = document.createElement("canvas");
  if (format === "portrait-4-5") {
    out.width = 960;
    out.height = 1200;
  } else {
    out.width = 1440;
    out.height = 810;
  }

  if (typeof out.captureStream !== "function") {
    throw new Error("Video recording is not supported in this browser.");
  }
  const codec = pickSupportedVideoMime();
  if (!codec) {
    throw new Error("No supported video codec (MP4/WebM) found in this browser.");
  }

  const stream = out.captureStream(fps);
  const recorder = new MediaRecorder(stream, {
    mimeType: codec.mime,
    videoBitsPerSecond: 3_500_000,
  });

  const chunks: Blob[] = [];
  let cancelled = false;
  let rafId: number | null = null;

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const promise = new Promise<{ cancelled: boolean; filename?: string; mime?: string }>(
    (resolve, reject) => {
      recorder.onerror = (ev) => reject((ev as unknown as { error?: Error }).error || new Error("MediaRecorder failed"));
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (cancelled) {
          resolve({ cancelled: true });
          return;
        }
        const blob = new Blob(chunks, { type: codec.mime });
        const filename = `${filenameBase}.${codec.ext}`;
        triggerDownload(blob, filename);
        resolve({ cancelled: false, filename, mime: codec.mime });
      };

      const totalMs = holdStartMs + durationMs + holdEndMs;
      const t0 = performance.now();

      const drawFrame = (progress: number) => {
        const chartCanvas = renderChartFrame(progress);
        const kickerText = getKickerForProgress ? getKickerForProgress(progress) : "";
        composeBrandedFrame(out, {
          chartCanvas,
          logoImg,
          format,
          title,
          subtitle,
          kickerText,
          sourceText,
          brandUrl,
        });
      };

      drawFrame(0);
      recorder.start(250);

      const step = (now: number) => {
        if (cancelled) {
          if (recorder.state !== "inactive") recorder.stop();
          return;
        }
        const elapsed = now - t0;
        const animElapsed = Math.max(0, elapsed - holdStartMs);
        const progress = Math.min(1, animElapsed / durationMs);

        drawFrame(progress);
        if (onProgress) onProgress(Math.min(1, elapsed / totalMs));

        if (elapsed < totalMs) {
          rafId = requestAnimationFrame(step);
        } else {
          drawFrame(1);
          if (recorder.state !== "inactive") recorder.stop();
        }
      };

      rafId = requestAnimationFrame(step);
    }
  );

  return {
    promise,
    cancel: () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (recorder.state !== "inactive") recorder.stop();
    },
  };
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  startY: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = String(text || "").split(/\s+/);
  let line = "";
  let y = startY;

  for (let i = 0; i < words.length; i += 1) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      line = words[i];
      y += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, y);
  }
  return y + lineHeight * 0.45;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
