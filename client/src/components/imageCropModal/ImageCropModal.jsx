import "./imageCropModal.css";
import React, { useEffect, useState } from "react";
import { CircularProgress } from "@mui/material";
import { Close, ZoomIn, CloudUpload } from "@mui/icons-material";

export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function cropImageToBlob({ imgSrc, aspectWidth, aspectHeight, zoom, offsetX, offsetY }) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = aspectWidth;
      canvas.height = aspectHeight;
      const ctx = canvas.getContext("2d");

      const targetRatio = aspectWidth / aspectHeight;
      const imgRatio = img.width / img.height;

      let baseDrawWidth;
      let baseDrawHeight;
      if (imgRatio > targetRatio) {
        baseDrawHeight = aspectHeight;
        baseDrawWidth = img.width * (aspectHeight / img.height);
      } else {
        baseDrawWidth = aspectWidth;
        baseDrawHeight = img.height * (aspectWidth / img.width);
      }

      const drawWidth = baseDrawWidth * zoom;
      const drawHeight = baseDrawHeight * zoom;

      const maxPanX = Math.max(0, (drawWidth - aspectWidth) / 2);
      const maxPanY = Math.max(0, (drawHeight - aspectHeight) / 2);

      const x = (aspectWidth - drawWidth) / 2 + (offsetX / 100) * maxPanX;
      const y = (aspectHeight - drawHeight) / 2 + (offsetY / 100) * maxPanY;

      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, aspectWidth, aspectHeight);
      ctx.drawImage(img, x, y, drawWidth, drawHeight);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("Could not process image"));
            return;
          }
          resolve(blob);
        },
        "image/jpeg",
        0.92
      );
    };
    img.onerror = () => reject(new Error("Failed to load image for cropping"));
    img.src = imgSrc;
  });
}

export default function ImageCropModal({
  title,
  src,
  variant = "avatar", // "avatar" | "cover"
  roundedGuide = true,
  outputWidth,
  outputHeight,
  uploading = false,
  error = "",
  onClose,
  onSave,
}) {
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [imgSize, setImgSize] = useState(null);

  const isAvatar = variant === "avatar";
  const targetWidth = outputWidth || (isAvatar ? 512 : 1200);
  const targetHeight = outputHeight || (isAvatar ? 512 : 400);
  const targetRatio = targetWidth / targetHeight;

  useEffect(() => {
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
    setImgSize(null);
  }, [src]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !uploading && typeof onClose === "function") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [uploading, onClose]);

  const getPreviewImageStyle = () => {
    if (!imgSize) {
      return { width: "100%", height: "100%", left: "0%", top: "0%" };
    }
    const imgRatio = imgSize.width / imgSize.height;

    const baseWidthPct = imgRatio > targetRatio ? (imgRatio / targetRatio) * 100 : 100;
    const baseHeightPct = imgRatio > targetRatio ? 100 : (targetRatio / imgRatio) * 100;

    const drawWidthPct = baseWidthPct * zoom;
    const drawHeightPct = baseHeightPct * zoom;

    const maxPanXPct = Math.max(0, (drawWidthPct - 100) / 2);
    const maxPanYPct = Math.max(0, (drawHeightPct - 100) / 2);

    const leftPct = (100 - drawWidthPct) / 2 + (offsetX / 100) * maxPanXPct;
    const topPct = (100 - drawHeightPct) / 2 + (offsetY / 100) * maxPanYPct;

    return {
      width: `${drawWidthPct}%`,
      height: `${drawHeightPct}%`,
      left: `${leftPct}%`,
      top: `${topPct}%`,
    };
  };

  const handleSave = async () => {
    if (uploading || typeof onSave !== "function") return;
    const blob = await cropImageToBlob({
      imgSrc: src,
      aspectWidth: targetWidth,
      aspectHeight: targetHeight,
      zoom,
      offsetX,
      offsetY,
    });
    await onSave(blob);
  };

  return (
    <div
      className="ib-modal-backdrop"
      onClick={() => !uploading && onClose?.()}
    >
      <div
        className="ib-modal crop-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ib-modal-header">
          <h2 className="ib-modal-title">{title}</h2>
          <button
            type="button"
            className="ib-modal-close"
            disabled={uploading}
            onClick={onClose}
            aria-label="Close"
          >
            <Close fontSize="small" />
          </button>
        </div>

        <div className="ib-modal-body">
          <div
            className={`crop-preview-stage ${isAvatar ? "is-avatar" : "is-cover"}`}
          >
            <img
              src={src}
              alt="Upload preview"
              className="crop-preview-img"
              onLoad={(e) =>
                setImgSize({
                  width: e.currentTarget.naturalWidth,
                  height: e.currentTarget.naturalHeight,
                })
              }
              style={getPreviewImageStyle()}
            />
            {isAvatar && (
              <div
                className={`crop-guide ${roundedGuide ? "circle" : "rounded-square"}`}
                aria-hidden="true"
              />
            )}
          </div>

          <div className="crop-controls">
            <label className="crop-slider-row">
              <span className="crop-slider-label">
                <ZoomIn fontSize="small" />
                <span>Zoom</span>
              </span>
              <input
                type="range"
                min="1"
                max="2.5"
                step="0.05"
                value={zoom}
                onChange={(e) => setZoom(parseFloat(e.target.value))}
              />
              <span className="crop-slider-val">{zoom.toFixed(1)}x</span>
            </label>

            <label className="crop-slider-row">
              <span className="crop-slider-label">Horizontal</span>
              <input
                type="range"
                min="-100"
                max="100"
                step="1"
                value={offsetX}
                onChange={(e) => setOffsetX(parseInt(e.target.value, 10))}
              />
            </label>

            <label className="crop-slider-row">
              <span className="crop-slider-label">Vertical</span>
              <input
                type="range"
                min="-100"
                max="100"
                step="1"
                value={offsetY}
                onChange={(e) => setOffsetY(parseInt(e.target.value, 10))}
              />
            </label>
          </div>

          {error && <div className="ib-error-banner" style={{ marginTop: "12px" }}>{error}</div>}
        </div>

        <div className="ib-modal-footer">
          <button
            type="button"
            className="ib-btn ib-btn-secondary"
            disabled={uploading}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className="ib-btn ib-btn-primary"
            disabled={uploading}
            onClick={handleSave}
          >
            {uploading ? (
              <>
                <CircularProgress size={16} color="inherit" />
                <span>Uploading...</span>
              </>
            ) : (
              <>
                <CloudUpload fontSize="small" />
                <span>Save Photo</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
