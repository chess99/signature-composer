const drawing = document.querySelector("#drawing");
const ink = drawing.getContext("2d");
const result = document.querySelector("#result");
const editor = document.querySelector("#editor");
const preview = document.querySelector("#preview");
const editorTitle = document.querySelector("#editor-title");
const previewTitle = document.querySelector("#preview-title");
const prompt = document.querySelector("#drawing-prompt");
const list = document.querySelector("#characters");
const count = document.querySelector("#character-count");
const undo = document.querySelector("#undo");
const clear = document.querySelector("#clear");
const next = document.querySelector("#next");
const showPreview = document.querySelector("#show-preview");
const back = document.querySelector("#back");
const remove = document.querySelector("#remove");
const reset = document.querySelector("#reset");
const download = document.querySelector("#download");
const dimensions = document.querySelector("#dimensions");
const status = document.querySelector("#status");

const inkColor = "#191624";
const lineWidth = 9;
const radius = lineWidth / 2;
const characters = [[]];
let current = 0;
let pointer = null;

function configureInk(context) {
  context.lineWidth = lineWidth;
  context.lineCap = context.lineJoin = "round";
  context.fillStyle = context.strokeStyle = inkColor;
}

function dot(context, point) {
  context.beginPath();
  context.arc(point.x, point.y, radius, 0, Math.PI * 2);
  context.fill();
}

function paintStrokes(context, strokes) {
  configureInk(context);
  for (const stroke of strokes) {
    if (stroke.length === 1) {
      dot(context, stroke[0]);
      continue;
    }
    context.beginPath();
    context.moveTo(stroke[0].x, stroke[0].y);
    for (const point of stroke.slice(1)) context.lineTo(point.x, point.y);
    context.stroke();
  }
}

function boundsOf(strokes) {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const stroke of strokes) {
    for (const point of stroke) {
      left = Math.min(left, point.x - radius);
      top = Math.min(top, point.y - radius);
      right = Math.max(right, point.x + radius);
      bottom = Math.max(bottom, point.y + radius);
    }
  }
  return { left, top, width: right - left, height: bottom - top };
}

function pointOf(event, bounds) {
  return {
    x: Math.max(radius, Math.min(drawing.width - radius, (event.clientX - bounds.left) * drawing.width / bounds.width)),
    y: Math.max(radius, Math.min(drawing.height - radius, (event.clientY - bounds.top) * drawing.height / bounds.height)),
  };
}

function paintDrawing() {
  ink.clearRect(0, 0, drawing.width, drawing.height);
  paintStrokes(ink, characters[current]);
}

function updateControls() {
  const hasInk = characters[current].length > 0;
  const hasAnyInk = characters.some(strokes => strokes.length);
  const drawingInProgress = pointer !== null;
  prompt.hidden = hasInk;
  undo.disabled = clear.disabled = drawingInProgress || !hasInk;
  next.disabled = drawingInProgress || (!hasInk && current === characters.length - 1);
  showPreview.disabled = drawingInProgress || !hasAnyInk;
  remove.disabled = drawingInProgress || editor.hidden || characters.length === 1;
  reset.disabled = drawingInProgress || (!hasAnyInk && characters.length === 1);
}

function updateCharacters() {
  count.textContent = "已写 " + characters.filter(strokes => strokes.length).length + " 字";
  list.replaceChildren(...characters.map((strokes, index) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    const thumbnail = document.createElement("canvas");
    const label = document.createElement("span");
    button.className = "character";
    button.type = "button";
    button.setAttribute("aria-current", String(index === current && !editor.hidden));
    thumbnail.width = 80;
    thumbnail.height = 56;
    thumbnail.setAttribute("aria-hidden", "true");
    if (strokes.length) {
      const bounds = boundsOf(strokes);
      const scale = Math.min(72 / bounds.width, 48 / bounds.height, 1);
      const context = thumbnail.getContext("2d");
      context.translate((thumbnail.width - bounds.width * scale) / 2, (thumbnail.height - bounds.height * scale) / 2);
      context.scale(scale, scale);
      context.translate(-bounds.left, -bounds.top);
      paintStrokes(context, strokes);
    }
    label.textContent = "第 " + (index + 1) + " 字";
    button.addEventListener("click", () => editCharacter(index));
    button.append(thumbnail, label);
    item.append(button);
    return item;
  }));
}

function refreshEditor() {
  editorTitle.textContent = "第 " + (current + 1) + " 字";
  paintDrawing();
  updateCharacters();
  updateControls();
}

function editCharacter(index) {
  if (pointer !== null) return;
  download.removeAttribute("href");
  current = index;
  editor.hidden = false;
  preview.hidden = true;
  status.textContent = "";
  refreshEditor();
  editorTitle.focus();
}

function renderResult(glyphs) {
  const margin = 22;
  const gap = 22;
  const layout = glyphs.map(strokes => {
    const bounds = boundsOf(strokes);
    const scale = Math.min(320 / bounds.width, 290 / bounds.height, 2);
    return { strokes, bounds, scale, width: bounds.width * scale, height: bounds.height * scale };
  });
  const height = Math.max(...layout.map(glyph => glyph.height));
  const width = layout.reduce((total, glyph) => total + glyph.width, (layout.length - 1) * gap);
  const fit = Math.min(1, 4096 / (width + 2 * margin));
  result.width = Math.ceil((width + 2 * margin) * fit);
  result.height = Math.ceil((height + 2 * margin) * fit);
  const context = result.getContext("2d");
  context.scale(fit, fit);
  let x = margin;
  for (const glyph of layout) {
    context.save();
    context.translate(x, margin + (height - glyph.height) / 2);
    context.scale(glyph.scale, glyph.scale);
    context.translate(-glyph.bounds.left, -glyph.bounds.top);
    paintStrokes(context, glyph.strokes);
    context.restore();
    x += glyph.width + gap;
  }
}

configureInk(ink);
drawing.addEventListener("pointerdown", event => {
  if (pointer !== null || event.button !== 0) return;
  pointer = event.pointerId;
  drawing.setPointerCapture(pointer);
  const point = pointOf(event, drawing.getBoundingClientRect());
  characters[current].push([point]);
  dot(ink, point);
  status.textContent = "";
  updateControls();
});

drawing.addEventListener("pointermove", event => {
  if (event.pointerId !== pointer) return;
  const strokes = characters[current];
  const stroke = strokes[strokes.length - 1];
  const samples = event.getCoalescedEvents?.();
  const bounds = drawing.getBoundingClientRect();
  ink.beginPath();
  ink.moveTo(stroke[stroke.length - 1].x, stroke[stroke.length - 1].y);
  for (const sample of samples?.length ? samples : [event]) {
    const point = pointOf(sample, bounds);
    stroke.push(point);
    ink.lineTo(point.x, point.y);
  }
  ink.stroke();
});

function finishStroke(event) {
  if (event.pointerId !== pointer) return;
  pointer = null;
  paintDrawing();
  updateCharacters();
  updateControls();
}

drawing.addEventListener("pointerup", finishStroke);
drawing.addEventListener("pointercancel", finishStroke);
drawing.addEventListener("lostpointercapture", finishStroke);

undo.addEventListener("click", () => {
  characters[current].pop();
  refreshEditor();
});
clear.addEventListener("click", () => {
  characters[current].length = 0;
  refreshEditor();
});
next.addEventListener("click", () => {
  if (current === characters.length - 1) characters.push([]);
  editCharacter(current + 1);
});
remove.addEventListener("click", () => {
  characters.splice(current, 1);
  editCharacter(Math.min(current, characters.length - 1));
});
reset.addEventListener("click", () => {
  if (!window.confirm("清空已经写好的字并重新开始？")) return;
  characters.splice(0, characters.length, []);
  result.width = result.height = 1;
  editCharacter(0);
});
back.addEventListener("click", () => editCharacter(current));
showPreview.addEventListener("click", () => {
  // Ignore an unused last slot when someone taps “下一字” before deciding to finish.
  const glyphs = characters.at(-1).length ? characters : characters.slice(0, -1);
  const blank = glyphs.findIndex(strokes => !strokes.length);
  if (blank !== -1) {
    editCharacter(blank);
    status.textContent = "第 " + (blank + 1) + " 字还是空的，请补写或删除。";
    return;
  }
  renderResult(glyphs);
  editor.hidden = true;
  preview.hidden = false;
  previewTitle.focus();
  dimensions.textContent = result.width + " × " + result.height + " 像素";
  updateCharacters();
  updateControls();
  download.href = result.toDataURL("image/png");
});
refreshEditor();
