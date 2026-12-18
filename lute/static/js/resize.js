"use strict";

let mouse_pos;
let widthDefault;
let trHeightDefault;
const borderWidth = 30; // drag click area is actually dependent on the pseudo element width. this is arbitrary high value
const wordFrame = document.getElementById("wordframeid");
const dictFramesCont = document.getElementById("dictframes");
const dictContainer = document.querySelector(".dictcontainer");
const readPaneRightBody = document.getElementById("read_pane_right_body") || readPaneRight;

applyInitialPaneSizes();

function resizeCol(e){
  const dx = mouse_pos - e.x;
  mouse_pos = e.x;
  // getting the width with computedStyle doesn't seem to be working correctly.
  // getting width directly, but for this initial width must be set via javascript 
  // so the style is inline for this code to work
  const currentWidthLeft = readPaneLeft.style.width;
  const readPaneWidth = parseFloat(window.getComputedStyle(readPaneContainer).getPropertyValue("width"));
  // const currentWidthLeft = parseFloat(window.getComputedStyle(readPaneLeft).getPropertyValue("width"));

  let lfWidthPct = parseFloat(currentWidthLeft) - (dx / readPaneWidth * 100);
  lfWidthPct = clamp(lfWidthPct, 25, 95);
  const rtWidthPct = (100 - lfWidthPct) * getReadPaneWidthRatio();

  readPaneLeft.style.width = `${lfWidthPct}%`;
  readPaneRight.style.width = `${rtWidthPct}%`;

  localStorage.setItem("textWidth", lfWidthPct);
}

function isMediaSideBySideSplit() {
  return window.innerWidth > 980 &&
    readPaneRight.classList.contains("has-media-panel") &&
    readPaneRightBody.classList.contains("panel-mode-split");
}

function resizeRow(e){
  if (isMediaSideBySideSplit()) return;
  if (e && e.preventDefault) e.preventDefault();
  const clientY = e.clientY || e.y;
  if (clientY === undefined) return;
  const dx = mouse_pos - clientY;
  mouse_pos = clientY;
  const currentHeightWordFrame = parseFloat(window.getComputedStyle(readPaneRightBody).gridTemplateRows.split(" ")[0]);
  const readPaneRightHeight = parseFloat(window.getComputedStyle(readPaneRightBody).getPropertyValue("height"));
  let wordFrameHeight = (currentHeightWordFrame / readPaneRightHeight * 100) - (dx / readPaneRightHeight * 100);
  wordFrameHeight = clamp(wordFrameHeight, 5, 95);

  if (readPaneRightBody.classList.contains("panel-mode-term") || readPaneRightBody.classList.contains("panel-mode-dict")) {
    if (window.LuteMediaSync && typeof window.LuteMediaSync.setPanelMode === "function") {
      window.LuteMediaSync.setPanelMode("split");
    }
  }
  readPaneRightBody.style.setProperty("grid-template-rows", `${wordFrameHeight}% 1fr`, "important");
  localStorage.setItem("trHeight", wordFrameHeight);
}

// ============================================================================
// MODERN MOBILE SHEET GESTURE ENGINE (Top Sheet & Middle Splitter)
// ============================================================================

// Helper to get current translateY / top-distance percentage of readPaneRight
function getSheetTranslateY() {
  try {
    const inlineH = readPaneRight.style.height;
    if (inlineH && inlineH.includes("vh")) {
      return 100 - parseFloat(inlineH);
    }
    const rect = readPaneRight.getBoundingClientRect();
    const vh = document.documentElement.clientHeight || window.innerHeight;
    if (vh > 0) {
      return 100 - ((rect.height / vh) * 100);
    }
  } catch (e) {}
  return 36;
}

// Force active iframe to re-synchronize its dimensions safely without mutating inline display
function refreshActiveDictFrame() {
  try {
    const activeFrame = document.querySelector(".dictframe.dict-active");
    if (activeFrame && activeFrame.contentWindow) {
      try {
        activeFrame.contentWindow.dispatchEvent(new Event("resize"));
      } catch(e) {}
    }
  } catch(e) {}
}

// Helper to snap readPaneRight smoothly with cubic-bezier easing
function snapSheetTo(targetTy) {
  const targetH = clamp(100 - targetTy, 8, 96);
  readPaneRight.style.setProperty("transition", "height 0.28s cubic-bezier(0.2, 0.8, 0.2, 1), transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1)", "important");
  readPaneRight.style.setProperty("height", `${targetH}vh`, "important");
  readPaneRight.style.setProperty("transform", "translateY(0)", "important");
  setTimeout(refreshActiveDictFrame, 300);
}

// 1. TOP DRAG HANDLE (Controls the entire bottom sheet)
const topDragHandle = document.getElementById("read_pane_top_handle");
if (topDragHandle) {
  let startY = 0;
  let startTime = 0;
  let initialTy = 36;
  let currentTy = 36;
  let isDragging = false;

  topDragHandle.addEventListener("pointerdown", function(e) {
    if (window.innerWidth <= 980) return;
    e.stopPropagation();
    e.preventDefault();
    startY = e.clientY || e.pageY || e.y;
    startTime = Date.now();
    initialTy = getSheetTranslateY();
    currentTy = initialTy;
    isDragging = false;

    setIFrameStatus("none");
    readPaneRight.style.setProperty("transition", "none", "important");

    if (topDragHandle.setPointerCapture) {
      try { topDragHandle.setPointerCapture(e.pointerId); } catch(err) {}
    }

    const onMove = function(ev) {
      const clientY = ev.clientY || ev.pageY || ev.y;
      if (clientY === undefined) return;
      const dy = clientY - startY;
      if (Math.abs(dy) > 4) {
        isDragging = true;
      }
      const vh = document.documentElement.clientHeight || window.innerHeight;
      let newTy = initialTy + (dy / vh * 100);
      newTy = clamp(newTy, 4, 92);
      const targetH = clamp(100 - newTy, 8, 96);
      readPaneRight.style.setProperty("height", `${targetH}vh`, "important");
      readPaneRight.style.setProperty("transform", "translateY(0)", "important");
      currentTy = newTy;
      ev.preventDefault();
    };

    const onEnd = function(ev) {
      topDragHandle.removeEventListener("pointermove", onMove);
      topDragHandle.removeEventListener("pointerup", onEnd);
      topDragHandle.removeEventListener("pointercancel", onEnd);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onEnd);
      document.removeEventListener("pointercancel", onEnd);

      if (topDragHandle.releasePointerCapture && ev.pointerId !== undefined) {
        try { topDragHandle.releasePointerCapture(ev.pointerId); } catch(err) {}
      }

      setIFrameStatus("auto");

      const duration = Date.now() - startTime;
      const totalDy = (ev.clientY || startY) - startY;

      // Tap-to-toggle detection (< 8px movement and < 350ms duration)
      if (!isDragging && Math.abs(totalDy) < 8 && duration < 350) {
        // Toggle between Fullscreen (height: 94vh / top: 6%) and Standard (height: 64vh / top: 36%)
        if (initialTy <= 18) {
          snapSheetTo(36);
        } else {
          snapSheetTo(6);
        }
        return;
      }

      // Drag release handling:
      // If pulled almost completely down (> 85% from top / height < 15vh), dismiss/close the bottom sheet
      if (currentTy > 85) {
        if (typeof closeRightPane === "function") {
          closeRightPane();
        } else {
          readPaneRight.style.setProperty("transition", "transform 0.25s ease", "important");
          readPaneRight.style.setProperty("transform", "translateY(105%)", "important");
        }
      } else {
        // Continuous granular freedom: leave sheet exactly where the user released it
        readPaneRight.style.removeProperty("transition");
        const targetH = clamp(100 - currentTy, 15, 96);
        readPaneRight.style.setProperty("height", `${targetH}vh`, "important");
        readPaneRight.style.setProperty("transform", "translateY(0)", "important");
        refreshActiveDictFrame();
      }
    };

    topDragHandle.addEventListener("pointermove", onMove, { passive: false });
    topDragHandle.addEventListener("pointerup", onEnd);
    topDragHandle.addEventListener("pointercancel", onEnd);
    document.addEventListener("pointermove", onMove, { passive: false });
    document.addEventListener("pointerup", onEnd);
    document.addEventListener("pointercancel", onEnd);
  });
}

// 2. MIDDLE SPLITTER HANDLE (Controls Term Form vs Dictionary / AI split)
const dictDragHandle = document.getElementById("dict_drag_handle");
if (dictDragHandle) {
  let startY = 0;
  let startTime = 0;
  let initialRowHeight = 42;
  let isDragging = false;

  function getWordFrameHeightPct() {
    try {
      const gridRows = window.getComputedStyle(readPaneRightBody).gridTemplateRows.split(" ");
      const row1Px = parseFloat(gridRows[0]);
      const totalH = parseFloat(window.getComputedStyle(readPaneRightBody).getPropertyValue("height"));
      if (totalH > 0) {
        return (row1Px / totalH) * 100;
      }
    } catch (e) {}
    return 42;
  }

  function setWordFrameRowHeight(pct, smooth = false) {
    pct = clamp(pct, 12, 85);
    if (readPaneRightBody.classList.contains("panel-mode-term") || readPaneRightBody.classList.contains("panel-mode-dict")) {
      if (window.LuteMediaSync && typeof window.LuteMediaSync.setPanelMode === "function") {
        window.LuteMediaSync.setPanelMode("split");
      }
    }
    if (smooth) {
      readPaneRightBody.style.setProperty("transition", "grid-template-rows 0.24s cubic-bezier(0.2, 0.8, 0.2, 1)", "important");
    } else {
      readPaneRightBody.style.removeProperty("transition");
    }
    readPaneRightBody.style.setProperty("grid-template-rows", `${pct}% 1fr`, "important");
    localStorage.setItem("trHeight", pct);
  }

  dictDragHandle.addEventListener("pointerdown", function(e) {
    if (document.body.classList.contains("media-fullscreen-active")) return;
    e.stopPropagation();
    e.preventDefault();
    startY = e.clientY || e.pageY || e.y;
    startTime = Date.now();
    initialRowHeight = getWordFrameHeightPct();
    isDragging = false;

    setIFrameStatus("none");
    readPaneRightBody.style.removeProperty("transition");

    if (dictDragHandle.setPointerCapture) {
      try { dictDragHandle.setPointerCapture(e.pointerId); } catch(err) {}
    }

    const onMove = function(ev) {
      const clientY = ev.clientY || ev.pageY || ev.y;
      if (clientY === undefined) return;
      const dy = clientY - startY;
      if (Math.abs(dy) > 4) {
        isDragging = true;
      }
      const paneHeight = parseFloat(window.getComputedStyle(readPaneRight).getPropertyValue("height")) || 500;
      let newHeightPct = initialRowHeight + (dy / paneHeight * 100);
      setWordFrameRowHeight(newHeightPct, false);
      ev.preventDefault();
    };

    const onEnd = function(ev) {
      dictDragHandle.removeEventListener("pointermove", onMove);
      dictDragHandle.removeEventListener("pointerup", onEnd);
      dictDragHandle.removeEventListener("pointercancel", onEnd);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onEnd);
      document.removeEventListener("pointercancel", onEnd);

      if (dictDragHandle.releasePointerCapture && ev.pointerId !== undefined) {
        try { dictDragHandle.releasePointerCapture(ev.pointerId); } catch(err) {}
      }

      setIFrameStatus("auto");

      const duration = Date.now() - startTime;
      const totalDy = (ev.clientY || startY) - startY;

      // Tap-to-toggle detection (< 8px movement and < 350ms duration)
      // Tapping the middle handle toggles between Dictionary/AI Focus Mode (15%) and Balanced Mode (42%)
      if (!isDragging && Math.abs(totalDy) < 8 && duration < 350) {
        const currentH = getWordFrameHeightPct();
        if (currentH <= 22) {
          setWordFrameRowHeight(42, true); // Restore balanced view
        } else {
          setWordFrameRowHeight(15, true); // Maximize AI / Dictionary view!
        }
      }

      refreshActiveDictFrame();
    };

    dictDragHandle.addEventListener("pointermove", onMove, { passive: false });
    dictDragHandle.addEventListener("pointerup", onEnd);
    dictDragHandle.addEventListener("pointercancel", onEnd);
    document.addEventListener("pointermove", onMove, { passive: false });
    document.addEventListener("pointerup", onEnd);
    document.addEventListener("pointercancel", onEnd);
  });
}

// Desktop Desktop-Only Left/Right column resizing
readPaneRight.addEventListener("mousedown", function(e){
  if (window.innerWidth <= 980) return;
  if (document.body.classList.contains("media-fullscreen-active")) return;
  if (e.target && e.target.closest && e.target.closest("#media-sync-dock")) return;
  const rect = readPaneRight.getBoundingClientRect();
  if (e.clientX - rect.left < borderWidth) {
    setIFrameStatus("none");
    mouse_pos = e.x;
    document.addEventListener("mousemove", resizeCol);
    e.preventDefault();
  }
});

// double click -> widen to 95% temporarily on desktop
readPaneRight.addEventListener("dblclick", function(e){
  if (window.innerWidth <= 980) return;
  if (document.body.classList.contains("media-fullscreen-active")) return;
  if (e.target != e.currentTarget) return;
  
  if (e.offsetX < borderWidth) {
    if (readPaneLeft.style.width == "95%") {
      const width = getFromLocalStorage("textWidth", widthDefault);
      readPaneLeft.style.width = `${width}%`;
      readPaneRight.style.width = `${(100 - width) * getReadPaneWidthRatio()}%`;
    } else {
      readPaneLeft.style.width = "95%";
      readPaneRight.style.width = `${5 * getReadPaneWidthRatio()}%`;
    }
  }
});

// Desktop Row Resizing (Top separator border of dictionary container)
if (dictContainer) {
  dictContainer.addEventListener("pointerdown", function(e){
    if (window.innerWidth <= 980) return;
    if (document.body.classList.contains("media-fullscreen-active")) return;
    // resize only if the top border is selected (fixes: clicking tabs area doesn't resize)
    if (e.target !== e.currentTarget) return;

    if (e.offsetY < borderWidth) {
      e.stopPropagation();
      setIFrameStatus("none");
      readPaneRightBody.style.transition = "unset";
      mouse_pos = e.clientY || e.y;
      document.addEventListener("pointermove", resizeRow);
      e.preventDefault();
    }
  });

  dictContainer.addEventListener("dblclick", function(e){
    if (window.innerWidth <= 980) return;
    if (e.target !== e.currentTarget) return;

    if (e.offsetY < borderWidth) {
      const currentRows = readPaneRightBody.style.gridTemplateRows || "";
      if (currentRows.split(" ")[0] === "5%") {
        readPaneRightBody.style.setProperty("grid-template-rows", `${getFromLocalStorage("trHeight", trHeightDefault)}% 1fr`, "important");
      } else {
        readPaneRightBody.style.setProperty("grid-template-rows", "5% 1fr", "important");
      }
    }
  });
}

function onPointerUpGlobal(){
  document.removeEventListener("mousemove", resizeCol);
  document.removeEventListener("pointermove", resizeRow);
  setIFrameStatus("auto");
  readPaneRight.style.removeProperty("transition");
  readPaneRightBody.style.removeProperty("transition");
  refreshActiveDictFrame();
}
document.addEventListener("pointerup", onPointerUpGlobal);
document.addEventListener("pointercancel", onPointerUpGlobal);

// if the iframes are clickable mousemove doesn't work correctly
function setIFrameStatus(status) {
  const mediaStage = document.getElementById("media-player-stage");
  if (!wordFrame || !dictFramesCont) return;
  if (status === "none") {
    wordFrame.style.setProperty("pointer-events", "none", "important");
    dictFramesCont.style.setProperty("pointer-events", "none", "important");
    if (mediaStage) mediaStage.style.setProperty("pointer-events", "none", "important");
  } else {
    wordFrame.style.removeProperty("pointer-events");
    dictFramesCont.style.removeProperty("pointer-events");
    if (mediaStage) mediaStage.style.removeProperty("pointer-events");
  }
}

// because right side is fixed. it's width value is different. need to find ratio
// basically: when gridContainer width is 100%, this doesn't mean that it takes the whole 
// viewport width. it can be less than that. but for the right side it's an absolute percentage value
function getReadPaneWidthRatio() {
  return parseFloat(window.getComputedStyle(readPaneContainer).getPropertyValue("width")) / parseFloat(document.documentElement.clientWidth);
}

function clamp (num, min, max) {
  return Math.min(Math.max(num, min), max);
}

function getTextWidthPercentage() {
  // returns percentage value
  const elementComputedStyle = window.getComputedStyle(readPaneLeft);
  return (parseFloat(elementComputedStyle.getPropertyValue("width")) / parseFloat(window.getComputedStyle(readPaneContainer).getPropertyValue("width"))) * 100;
  // return parseFloat(elementComputedStyle.width);
}

function getWordFrameHeightPercentage() {
  // returns percentage value
  // const elementComputedStyle = window.getComputedStyle(dictContainer);
  return (parseFloat(window.getComputedStyle(readPaneRightBody).gridTemplateRows.split(" ")[0]) / parseFloat(window.getComputedStyle(readPaneRightBody).getPropertyValue("height"))) * 100;
  // return parseFloat(elementComputedStyle.width);
}

function applyInitialPaneSizes() {
  if (document.body.classList.contains("media-fullscreen-active")) return;
  widthDefault = getTextWidthPercentage();
  trHeightDefault = getWordFrameHeightPercentage();

  const width = getFromLocalStorage("textWidth", widthDefault);
  const height = getFromLocalStorage("trHeight", trHeightDefault);
  const ratio = getReadPaneWidthRatio();
  const pane_right_width = (100 - width) * ratio;

  readPaneLeft.style.width = `${width}%`;
  readPaneRight.style.width = `${pane_right_width}%`;
  if (!isMediaSideBySideSplit()) {
    readPaneRightBody.style.gridTemplateRows = `${height}% 1fr`;
  }
}

function getFromLocalStorage(item, defaultVal) {
  // return Number(localStorage.getItem(item) ?? defaultVal);
  const storageVal = localStorage.getItem(item);
  
  if ((!storageVal) || isNaN(storageVal)) {
    return Number(defaultVal);
  } else {
    return Number(storageVal);
  }
}
