const drawing = document.querySelector("#drawing");
const drawingSurface = document.querySelector("#drawing-surface");
const ink = drawing.getContext("2d");
const result = document.querySelector("#result");
const resultImg = document.querySelector("#result-img");
const previewSurface = document.querySelector("#preview-surface");
const editor = document.querySelector("#editor");
const preview = document.querySelector("#preview");
const editorTitle = document.querySelector("#editor-title");
const previewTitle = document.querySelector("#preview-title");
const promptEl = document.querySelector("#drawing-prompt");
const list = document.querySelector("#characters");
const countEl = document.querySelector("#character-count");
const liveStripWrap = document.querySelector("#live-strip-wrap");
const liveStripBtn = document.querySelector("#live-strip-btn");
const liveStripCanvas = document.querySelector("#live-strip-canvas");

const undoBtn = document.querySelector("#undo");
const redoBtn = document.querySelector("#redo");
const clearBtn = document.querySelector("#clear");
const nextBtn = document.querySelector("#next");
const showPreviewBtn = document.querySelector("#show-preview");
const backBtn = document.querySelector("#back");
const movePrevBtn = document.querySelector("#move-prev");
const moveNextBtn = document.querySelector("#move-next");
const removeBtn = document.querySelector("#remove");
const resetBtn = document.querySelector("#reset");
const copyImageBtn = document.querySelector("#copy-image");
const downloadLink = document.querySelector("#download");
const hostOrigin = location.protocol === "file:" ? "*" : location.origin;
function signal(value) {
  if (parent !== window) parent.postMessage(value, hostOrigin);
}
// 只发送固定的动作名及容器高度。笔迹、字符、导出链接和剪贴板不跨文档。
let hasWritten = false;
downloadLink.addEventListener("click", () => {
  if (downloadLink.hasAttribute("href")) signal("signature_download");
});
const dimensionsEl = document.querySelector("#dimensions");
const statusEl = document.querySelector("#status");
const previewStatusEl = document.querySelector("#preview-status");

const toggleCalligraphyBtn = document.querySelector("#toggle-calligraphy");
const toggleGridBtn = document.querySelector("#toggle-grid");
const spacingInput = document.querySelector("#spacing");
const spacingValueEl = document.querySelector("#spacing-value");

const slots = [{ strokes: [], redo: [] }];
let current = 0;
let pointer = null;
let resetConfirmTimer = null;

const brush = {
  color: "#141414",
  width: 12,
  calligraphy: true,
  grid: true,
};

const exportOpts = {
  spacing: 28,
  direction: "horizontal",
  scaleMode: "proportional",
  bg: "transparent",
};

const canCopyImage = typeof ClipboardItem !== "undefined" && Boolean(navigator.clipboard?.write);
if (!canCopyImage) {
  copyImageBtn.hidden = true;
}

function activeStrokes() {
  return slots[current].strokes;
}

function pointOf(event, bounds) {
  const pad = brush.width * 0.75;
  return {
    x: Math.max(pad, Math.min(drawing.width - pad, ((event.clientX - bounds.left) * drawing.width) / bounds.width)),
    y: Math.max(pad, Math.min(drawing.height - pad, ((event.clientY - bounds.top) * drawing.height) / bounds.height)),
    t: event.timeStamp || performance.now(),
    p: event.pointerType === "pen" && event.pressure > 0 ? event.pressure : 0,
  };
}

function filterStrokePoints(stroke) {
  if (stroke.length <= 2) return stroke;
  const filtered = [stroke[0]];
  for (let i = 1; i < stroke.length - 1; i += 1) {
    const prev = filtered[filtered.length - 1];
    const curr = stroke[i];
    if (Math.hypot(curr.x - prev.x, curr.y - prev.y) >= 2.2) {
      filtered.push(curr);
    }
  }
  filtered.push(stroke[stroke.length - 1]);
  return filtered;
}

function widthForSample(curr, prev, prevWidth, baseWidth) {
  if (curr.p > 0) {
    const target = baseWidth * (0.38 + curr.p * 0.96);
    return prevWidth * 0.45 + target * 0.55;
  }
  const dist = Math.hypot(curr.x - prev.x, curr.y - prev.y);
  const dt = Math.max(curr.t - prev.t, 4);
  const velocity = dist / dt; // canvas units per ms
  const normalized = Math.min(1, velocity / 2.8);
  const target = baseWidth * (1.18 - normalized * 0.68);
  return prevWidth * 0.68 + target * 0.32;
}

function computeStrokeWidths(points, baseWidth, calligraphy) {
  if (!calligraphy) {
    return points.map(() => baseWidth);
  }
  const widths = [baseWidth * 0.92];
  for (let i = 1; i < points.length; i += 1) {
    widths.push(widthForSample(points[i], points[i - 1], widths[i - 1], baseWidth));
  }
  if (widths.length >= 3) {
    widths[widths.length - 1] *= 0.82;
  }
  return widths;
}

function drawVariableQuad(context, p0, p1, p2, w0, w1, color) {
  const segLen = Math.hypot(p1.x - p0.x, p1.y - p0.y) + Math.hypot(p2.x - p1.x, p2.y - p1.y);
  const steps = Math.max(2, Math.ceil(segLen / 4));
  context.strokeStyle = color;
  context.lineCap = "round";
  context.lineJoin = "round";
  let prevX = p0.x;
  let prevY = p0.y;
  for (let s = 1; s <= steps; s += 1) {
    const t = s / steps;
    const inv = 1 - t;
    const x = inv * inv * p0.x + 2 * inv * t * p1.x + t * t * p2.x;
    const y = inv * inv * p0.y + 2 * inv * t * p1.y + t * t * p2.y;
    context.lineWidth = w0 + (w1 - w0) * t;
    context.beginPath();
    context.moveTo(prevX, prevY);
    context.lineTo(x, y);
    context.stroke();
    prevX = x;
    prevY = y;
  }
}

function dot(context, point, diameter, color) {
  context.fillStyle = color;
  context.beginPath();
  context.arc(point.x, point.y, diameter / 2, 0, Math.PI * 2);
  context.fill();
}

function paintStrokes(context, strokes, opts) {
  const { color, width, calligraphy } = opts;
  for (const rawStroke of strokes) {
    const points = filterStrokePoints(rawStroke);
    if (!points.length) continue;
    if (points.length === 1) {
      dot(context, points[0], calligraphy ? width * 1.15 : width, color);
      continue;
    }
    if (points.length === 2) {
      const widths = computeStrokeWidths(points, width, calligraphy);
      drawVariableQuad(
        context,
        points[0],
        { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 },
        points[1],
        widths[0],
        widths[1],
        color
      );
      continue;
    }

    const widths = computeStrokeWidths(points, width, calligraphy);
    if (!calligraphy) {
      context.strokeStyle = color;
      context.lineWidth = width;
      context.lineCap = "round";
      context.lineJoin = "round";
      context.beginPath();
      context.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length - 1; i += 1) {
        const midX = (points[i].x + points[i + 1].x) / 2;
        const midY = (points[i].y + points[i + 1].y) / 2;
        context.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
      }
      const last = points[points.length - 1];
      context.lineTo(last.x, last.y);
      context.stroke();
      continue;
    }

    let start = points[0];
    let startWidth = widths[0];
    for (let i = 1; i < points.length - 1; i += 1) {
      const mid = {
        x: (points[i].x + points[i + 1].x) / 2,
        y: (points[i].y + points[i + 1].y) / 2,
      };
      const endWidth = (widths[i] + widths[i + 1]) / 2;
      drawVariableQuad(context, start, points[i], mid, startWidth, endWidth, color);
      start = mid;
      startWidth = endWidth;
    }
    const last = points[points.length - 1];
    drawVariableQuad(
      context,
      start,
      { x: (start.x + last.x) / 2, y: (start.y + last.y) / 2 },
      last,
      startWidth,
      widths[widths.length - 1],
      color
    );
  }
}

function boundsOf(strokes, baseWidth) {
  const pad = baseWidth * 0.72;
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const stroke of strokes) {
    for (const point of stroke) {
      left = Math.min(left, point.x - pad);
      top = Math.min(top, point.y - pad);
      right = Math.max(right, point.x + pad);
      bottom = Math.max(bottom, point.y + pad);
    }
  }
  return {
    left,
    top,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top),
  };
}

function paintDrawing() {
  ink.clearRect(0, 0, drawing.width, drawing.height);
  paintStrokes(ink, activeStrokes(), brush);
}

function renderMerged(targetCanvas, glyphs, opts) {
  const { spacing, direction, scaleMode, bg, maxEdge = 4096, margin = 28 } = opts;
  const boundsList = glyphs.map(strokes => boundsOf(strokes, brush.width));
  const maxSpan = Math.max(...boundsList.map(b => Math.max(b.width, b.height)), 260);
  const commonScale = Math.min(300 / maxSpan, 1.35);

  const layout = glyphs.map((strokes, idx) => {
    const bounds = boundsList[idx];
    const scale = scaleMode === "uniform"
      ? Math.min(300 / bounds.width, 280 / bounds.height, 1.75)
      : commonScale;
    return {
      strokes,
      bounds,
      scale,
      width: bounds.width * scale,
      height: bounds.height * scale,
    };
  });

  const isVertical = direction === "vertical";
  const contentWidth = isVertical
    ? Math.max(...layout.map(g => g.width))
    : layout.reduce((sum, g) => sum + g.width, Math.max(0, layout.length - 1) * spacing);
  const contentHeight = isVertical
    ? layout.reduce((sum, g) => sum + g.height, Math.max(0, layout.length - 1) * spacing)
    : Math.max(...layout.map(g => g.height));

  const rawWidth = contentWidth + margin * 2;
  const rawHeight = contentHeight + margin * 2;
  const fit = Math.min(1, maxEdge / Math.max(rawWidth, rawHeight));

  targetCanvas.width = Math.max(1, Math.ceil(rawWidth * fit));
  targetCanvas.height = Math.max(1, Math.ceil(rawHeight * fit));

  const ctx = targetCanvas.getContext("2d");
  ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);

  if (bg === "white") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);
  }

  ctx.save();
  ctx.scale(fit, fit);

  let offset = margin;
  for (const glyph of layout) {
    ctx.save();
    if (isVertical) {
      ctx.translate(margin + (contentWidth - glyph.width) / 2, offset);
      offset += glyph.height + spacing;
    } else {
      ctx.translate(offset, margin + (contentHeight - glyph.height) / 2);
      offset += glyph.width + spacing;
    }
    ctx.scale(glyph.scale, glyph.scale);
    ctx.translate(-glyph.bounds.left, -glyph.bounds.top);
    paintStrokes(ctx, glyph.strokes, brush);
    ctx.restore();
  }

  ctx.restore();
  return { width: targetCanvas.width, height: targetCanvas.height };
}

function updateLiveStrip() {
  const nonEmpty = slots.map(s => s.strokes).filter(s => s.length > 0);
  if (!nonEmpty.length) {
    liveStripWrap.hidden = true;
    return;
  }
  liveStripWrap.hidden = false;
  renderMerged(liveStripCanvas, nonEmpty, {
    spacing: exportOpts.spacing,
    direction: "horizontal",
    scaleMode: exportOpts.scaleMode,
    bg: "transparent",
    maxEdge: 560,
    margin: 12,
  });
}

function resetResetConfirm() {
  if (resetConfirmTimer) {
    clearTimeout(resetConfirmTimer);
    resetConfirmTimer = null;
  }
  resetBtn.textContent = "重新开始";
  resetBtn.classList.remove("danger");
  delete resetBtn.dataset.confirming;
}

function updateControls() {
  const slot = slots[current];
  const hasInk = slot.strokes.length > 0;
  const hasRedo = slot.redo.length > 0;
  const hasAnyInk = slots.some(s => s.strokes.length > 0);
  const busy = pointer !== null;

  promptEl.hidden = hasInk;
  promptEl.textContent = `在格内写第 ${current + 1} 字`;

  undoBtn.disabled = busy || !hasInk;
  redoBtn.disabled = busy || !hasRedo;
  clearBtn.disabled = busy || !hasInk;
  nextBtn.disabled = busy || (!hasInk && current === slots.length - 1);
  showPreviewBtn.disabled = busy || !hasAnyInk;

  movePrevBtn.disabled = busy || editor.hidden || current === 0;
  moveNextBtn.disabled = busy || editor.hidden || current === slots.length - 1;
  removeBtn.disabled = busy || editor.hidden || slots.length === 1;
  resetBtn.disabled = busy || (!hasAnyInk && slots.length === 1);
}

function updateCharacters() {
  const writtenCount = slots.filter(s => s.strokes.length > 0).length;
  countEl.textContent = `已写 ${writtenCount} 字`;

  const items = slots.map((slot, index) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    const thumbnail = document.createElement("canvas");
    const label = document.createElement("span");

    button.className = "character";
    button.type = "button";
    button.setAttribute("aria-current", String(index === current && !editor.hidden));
    thumbnail.width = 96;
    thumbnail.height = 64;
    thumbnail.setAttribute("aria-hidden", "true");

    if (slot.strokes.length) {
      const bounds = boundsOf(slot.strokes, brush.width);
      const scale = Math.min(84 / bounds.width, 54 / bounds.height, 1);
      const ctx = thumbnail.getContext("2d");
      ctx.translate((thumbnail.width - bounds.width * scale) / 2, (thumbnail.height - bounds.height * scale) / 2);
      ctx.scale(scale, scale);
      ctx.translate(-bounds.left, -bounds.top);
      paintStrokes(ctx, slot.strokes, brush);
    }

    label.textContent = `第 ${index + 1} 字`;
    button.addEventListener("click", () => editCharacter(index));
    button.append(thumbnail, label);
    item.append(button);
    return item;
  });

  const addItem = document.createElement("li");
  const addButton = document.createElement("button");
  addButton.className = "character add-slot";
  addButton.type = "button";
  addButton.innerHTML = '<span class="add-plus" aria-hidden="true">+</span><span>加一字</span>';
  addButton.addEventListener("click", () => {
    if (pointer !== null) return;
    slots.push({ strokes: [], redo: [] });
    editCharacter(slots.length - 1);
  });
  addItem.append(addButton);
  items.push(addItem);

  list.replaceChildren(...items);
}

function refreshEditor() {
  editorTitle.textContent = `第 ${current + 1} 字`;
  paintDrawing();
  updateCharacters();
  updateLiveStrip();
  updateControls();
}

function editCharacter(index) {
  if (pointer !== null) return;
  downloadLink.removeAttribute("href");
  current = index;
  editor.hidden = false;
  preview.hidden = true;
  statusEl.textContent = "";
  previewStatusEl.textContent = "";
  resetResetConfirm();
  refreshEditor();
  editorTitle.focus();
}

function collectGlyphsForPreview() {
  const glyphs = slots.at(-1).strokes.length ? slots : slots.slice(0, -1);
  const blank = glyphs.findIndex(s => !s.strokes.length);
  if (blank !== -1) {
    editCharacter(blank);
    statusEl.textContent = `第 ${blank + 1} 字还是空的，请补写或删除后再预览。`;
    return null;
  }
  return glyphs.map(s => s.strokes);
}

function updatePreviewOutput() {
  const glyphs = collectGlyphsForPreview();
  if (!glyphs) return false;

  const { width, height } = renderMerged(result, glyphs, exportOpts);
  const dataUrl = result.toDataURL("image/png");
  previewSurface.dataset.surface = exportOpts.bg === "white" ? "paper" : "checker";
  resultImg.src = dataUrl;
  downloadLink.href = dataUrl;
  downloadLink.download = exportOpts.bg === "white" ? "手写签名-白底.png" : "手写签名.png";
  dimensionsEl.textContent = `${width} × ${height} px`;
  return true;
}

function openPreview() {
  if (pointer !== null) return;
  if (!updatePreviewOutput()) return;
  editor.hidden = true;
  preview.hidden = false;
  previewStatusEl.textContent = "";
  resetResetConfirm();
  updateCharacters();
  updateControls();
  previewTitle.focus();
  signal("signature_preview");
}

/* Pointer drawing */
let livePrevPoint = null;
let livePrevWidth = brush.width;

drawing.addEventListener("pointerdown", event => {
  if (pointer !== null || event.button !== 0) return;
  pointer = event.pointerId;
  drawing.setPointerCapture(pointer);
  const slot = slots[current];
  slot.redo.length = 0;

  const point = pointOf(event, drawing.getBoundingClientRect());
  slot.strokes.push([point]);
  livePrevPoint = point;
  livePrevWidth = brush.width * 0.92;
  dot(ink, point, brush.calligraphy ? brush.width * 1.1 : brush.width, brush.color);
  statusEl.textContent = "";
  resetResetConfirm();
  updateControls();
});

drawing.addEventListener("pointermove", event => {
  if (event.pointerId !== pointer) return;
  const stroke = slots[current].strokes.at(-1);
  const samples = event.getCoalescedEvents?.();
  const bounds = drawing.getBoundingClientRect();

  ink.strokeStyle = brush.color;
  ink.lineCap = "round";
  ink.lineJoin = "round";

  for (const sample of samples?.length ? samples : [event]) {
    const point = pointOf(sample, bounds);
    stroke.push(point);
    const nextWidth = brush.calligraphy
      ? widthForSample(point, livePrevPoint, livePrevWidth, brush.width)
      : brush.width;
    ink.lineWidth = (livePrevWidth + nextWidth) / 2;
    ink.beginPath();
    ink.moveTo(livePrevPoint.x, livePrevPoint.y);
    ink.lineTo(point.x, point.y);
    ink.stroke();
    livePrevPoint = point;
    livePrevWidth = nextWidth;
  }
});

function finishStroke(event) {
  if (event.pointerId !== pointer) return;
  if (!hasWritten) {
    hasWritten = true;
    signal("signature_start");
  }
  pointer = null;
  livePrevPoint = null;
  paintDrawing();
  updateCharacters();
  updateLiveStrip();
  updateControls();
}

drawing.addEventListener("pointerup", finishStroke);
drawing.addEventListener("pointercancel", finishStroke);
drawing.addEventListener("lostpointercapture", finishStroke);

/* Brush toolbar events */
document.querySelectorAll("[data-color]").forEach(btn => {
  btn.addEventListener("click", () => {
    brush.color = btn.dataset.color;
    document.querySelectorAll("[data-color]").forEach(other => {
      other.setAttribute("aria-pressed", String(other === btn));
    });
    refreshEditor();
    if (!preview.hidden) updatePreviewOutput();
  });
});

document.querySelectorAll("[data-width]").forEach(btn => {
  btn.addEventListener("click", () => {
    brush.width = Number(btn.dataset.width);
    document.querySelectorAll("[data-width]").forEach(other => {
      other.setAttribute("aria-pressed", String(other === btn));
    });
    refreshEditor();
    if (!preview.hidden) updatePreviewOutput();
  });
});

toggleCalligraphyBtn.addEventListener("click", () => {
  brush.calligraphy = !brush.calligraphy;
  toggleCalligraphyBtn.setAttribute("aria-pressed", String(brush.calligraphy));
  refreshEditor();
  if (!preview.hidden) updatePreviewOutput();
});

toggleGridBtn.addEventListener("click", () => {
  brush.grid = !brush.grid;
  toggleGridBtn.setAttribute("aria-pressed", String(brush.grid));
  drawingSurface.classList.toggle("no-grid", !brush.grid);
});

/* Editor actions */
function handleUndo() {
  const slot = slots[current];
  if (pointer !== null || !slot.strokes.length) return;
  slot.redo.push(slot.strokes.pop());
  refreshEditor();
}

function handleRedo() {
  const slot = slots[current];
  if (pointer !== null || !slot.redo.length) return;
  slot.strokes.push(slot.redo.pop());
  refreshEditor();
}

undoBtn.addEventListener("click", handleUndo);
redoBtn.addEventListener("click", handleRedo);

clearBtn.addEventListener("click", () => {
  if (pointer !== null) return;
  slots[current].strokes.length = 0;
  slots[current].redo.length = 0;
  refreshEditor();
});

nextBtn.addEventListener("click", () => {
  if (current === slots.length - 1) {
    slots.push({ strokes: [], redo: [] });
  }
  editCharacter(current + 1);
});

movePrevBtn.addEventListener("click", () => {
  if (pointer !== null || current === 0) return;
  [slots[current - 1], slots[current]] = [slots[current], slots[current - 1]];
  current -= 1;
  refreshEditor();
});

moveNextBtn.addEventListener("click", () => {
  if (pointer !== null || current >= slots.length - 1) return;
  [slots[current], slots[current + 1]] = [slots[current + 1], slots[current]];
  current += 1;
  refreshEditor();
});

removeBtn.addEventListener("click", () => {
  if (pointer !== null || slots.length === 1) return;
  slots.splice(current, 1);
  editCharacter(Math.min(current, slots.length - 1));
});

resetBtn.addEventListener("click", () => {
  if (pointer !== null) return;
  if (resetBtn.dataset.confirming !== "true") {
    resetBtn.dataset.confirming = "true";
    resetBtn.textContent = "确认清空？";
    resetBtn.classList.add("danger");
    resetConfirmTimer = setTimeout(resetResetConfirm, 3000);
    return;
  }
  resetResetConfirm();
  slots.splice(0, slots.length, { strokes: [], redo: [] });
  result.width = result.height = 1;
  resultImg.removeAttribute("src");
  editCharacter(0);
});

showPreviewBtn.addEventListener("click", openPreview);
liveStripBtn.addEventListener("click", openPreview);
backBtn.addEventListener("click", () => editCharacter(current));

/* Preview & Export controls */
spacingInput.addEventListener("input", () => {
  exportOpts.spacing = Number(spacingInput.value);
  spacingValueEl.textContent = `${exportOpts.spacing} px`;
  updateLiveStrip();
  if (!preview.hidden) updatePreviewOutput();
});

document.querySelectorAll("[data-direction]").forEach(btn => {
  btn.addEventListener("click", () => {
    exportOpts.direction = btn.dataset.direction;
    document.querySelectorAll("[data-direction]").forEach(other => {
      other.setAttribute("aria-pressed", String(other === btn));
    });
    if (!preview.hidden) updatePreviewOutput();
  });
});

document.querySelectorAll("[data-scale-mode]").forEach(btn => {
  btn.addEventListener("click", () => {
    exportOpts.scaleMode = btn.dataset.scaleMode;
    document.querySelectorAll("[data-scale-mode]").forEach(other => {
      other.setAttribute("aria-pressed", String(other === btn));
    });
    updateLiveStrip();
    if (!preview.hidden) updatePreviewOutput();
  });
});

document.querySelectorAll("[data-export-bg]").forEach(btn => {
  btn.addEventListener("click", () => {
    exportOpts.bg = btn.dataset.exportBg;
    document.querySelectorAll("[data-export-bg]").forEach(other => {
      other.setAttribute("aria-pressed", String(other === btn));
    });
    if (!preview.hidden) updatePreviewOutput();
  });
});

copyImageBtn.addEventListener("click", async () => {
  if (!canCopyImage) return;
  try {
    const blob = await new Promise((resolve, reject) => {
      result.toBlob(b => (b ? resolve(b) : reject(new Error("生成图片失败"))), "image/png");
    });
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    signal("signature_copy");
    previewStatusEl.textContent = "已复制到剪贴板，可直接粘贴到 Word、WPS 或微信。";
  } catch {
    previewStatusEl.textContent = "当前浏览器限制了剪贴板写入，请点击「下载 PNG」或长按图片保存。";
  }
});

/* Keyboard shortcuts */
document.addEventListener("keydown", event => {
  if (editor.hidden) return;
  if (!(event.metaKey || event.ctrlKey)) return;
  const key = event.key.toLowerCase();
  if (key === "z" && !event.shiftKey) {
    event.preventDefault();
    handleUndo();
  } else if ((key === "z" && event.shiftKey) || key === "y") {
    event.preventDefault();
    handleRedo();
  }
});

refreshEditor();

if (parent !== window) {
  const workspace = document.querySelector(".workspace");
  new ResizeObserver(() => signal(Math.ceil(workspace.getBoundingClientRect().height) + 6)).observe(workspace);
  window.addEventListener("message", event => {
    if (event.source !== parent || typeof event.data?.compact !== "boolean") return;
    const { height, compact } = event.data;
    if (!Number.isFinite(height) || height <= 0) return;
    document.body.classList.toggle("landscape", compact);
    document.body.style.setProperty("--landscape-size", Math.round(height * .56) + "px");
  });
}
