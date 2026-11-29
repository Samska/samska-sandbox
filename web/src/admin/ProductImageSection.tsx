import { useEffect, useRef, useState } from "react";
import type { ProductResponse } from "../catalog/catalogApi";
import ProductMedia from "../catalog/ProductMedia";
import { hasCuratedMedia } from "../catalog/mediaCatalog";
import Button from "../ui/Button";
import FormField from "../ui/FormField";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

export default function ProductImageSection({
  idPrefix,
  mode,
  product,
  name,
  selectedFile,
  previewUrl,
  removalStaged,
  isBusy,
  showRemoval = true,
  onSelectFile,
  onClearSelection,
  onStageRemoval,
  onUndoRemoval,
}: {
  idPrefix: string;
  mode: "create" | "edit";
  product: ProductResponse | null;
  name: string;
  selectedFile: File | null;
  previewUrl: string | null;
  removalStaged: boolean;
  isBusy: boolean;
  showRemoval?: boolean;
  onSelectFile: (file: File | null) => void;
  onClearSelection: () => void;
  onStageRemoval: () => void;
  onUndoRemoval: () => void;
}) {
  useLanguage();
  const [isConfirmingRemoval, setIsConfirmingRemoval] = useState(false);
  const [fileInputKey, setFileInputKey] = useState(0);
  const confirmHeadingRef = useRef<HTMLHeadingElement>(null);
  const cancelConfirmRef = useRef<HTMLButtonElement>(null);
  const undoButtonRef = useRef<HTMLButtonElement>(null);
  const removeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isConfirmingRemoval) {
      confirmHeadingRef.current?.focus();
    }
  }, [isConfirmingRemoval]);

  useEffect(() => {
    if (selectedFile === null) {
      setFileInputKey((key) => key + 1);
    }
  }, [selectedFile]);

  const placeholder = {
    id: "",
    name: name.trim().length > 0 ? name : t("productImageSection.newProduct"),
    mediaKey: null,
    uploadedMediaId: null,
  };
  const displayProduct =
    removalStaged && product !== null
      ? { ...product, uploadedMediaId: null }
      : (product ?? placeholder);
  const sourceOverride = selectedFile !== null ? previewUrl : undefined;
  const hasSavedUpload = product !== null && product.uploadedMediaId !== null;

  function confirmRemoval() {
    onStageRemoval();
    setIsConfirmingRemoval(false);
    undoButtonRef.current?.focus();
  }

  function cancelRemoval() {
    setIsConfirmingRemoval(false);
    removeButtonRef.current?.focus();
  }

  return (
    <section
      className="grid gap-4 rounded-sm border-[1.5px] border-ink bg-surface p-5"
      aria-labelledby={`${idPrefix}-image`}
    >
      <h2 id={`${idPrefix}-image`} className="text-lg leading-[1.15] text-ink">
        {t("productImageSection.productImage")}
      </h2>
      <div className="grid gap-5 min-[44rem]:grid-cols-[10rem_minmax(0,1fr)]">
        <div className="w-40 max-w-full">
          <ProductMedia product={displayProduct} variant="square" sourceOverride={sourceOverride} />
        </div>
        <div className="grid content-start gap-3">
          <p className="text-sm leading-relaxed text-muted">
            {stateText({ mode, product, selectedFile, removalStaged })}
          </p>
          <FormField
            id={`${idPrefix}-file`}
            label={t("productImageSection.imageFile")}
            error={null}
          >
            {(control) => (
              <input
                {...control}
                key={fileInputKey}
                type="file"
                accept="image/jpeg,.jpg,.jpeg"
                disabled={isBusy}
                onChange={(event) => onSelectFile(event.target.files?.[0] ?? null)}
              />
            )}
          </FormField>
          <p className="text-xs leading-relaxed text-muted">{t("productImageSection.guidance")}</p>
          <div className="flex flex-wrap gap-2">
            {selectedFile !== null ? (
              <Button variant="secondary" size="sm" onClick={onClearSelection} disabled={isBusy}>
                {t("productImageSection.clearSelection")}
              </Button>
            ) : removalStaged ? (
              <Button
                ref={undoButtonRef}
                variant="secondary"
                size="sm"
                onClick={onUndoRemoval}
                disabled={isBusy}
              >
                {t("productImageSection.keepUploadedImage")}
              </Button>
            ) : showRemoval && hasSavedUpload ? (
              <Button
                ref={removeButtonRef}
                variant="danger"
                size="sm"
                onClick={() => setIsConfirmingRemoval(true)}
                disabled={isBusy}
              >
                {t("productImageSection.removeImage")}
              </Button>
            ) : null}
          </div>
          {isConfirmingRemoval && product !== null ? (
            <div
              className="grid gap-3 rounded-sm border border-danger bg-surface-muted p-3"
              role="group"
              aria-labelledby={`${idPrefix}-remove-heading`}
            >
              <h3
                id={`${idPrefix}-remove-heading`}
                ref={confirmHeadingRef}
                tabIndex={-1}
                className="font-bold text-ink"
              >
                {t("productImageSection.removeTheUploadedImage")}
              </h3>
              <p className="text-sm text-muted">
                {t("productImageSection.willShow", { fallback: removalFallback(product) })}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  ref={cancelConfirmRef}
                  variant="secondary"
                  size="sm"
                  onClick={cancelRemoval}
                  disabled={isBusy}
                >
                  {t("productImageSection.cancel")}
                </Button>
                <Button variant="danger" size="sm" onClick={confirmRemoval} disabled={isBusy}>
                  {t("productImageSection.removeOnSave")}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function stateText({
  mode,
  product,
  selectedFile,
  removalStaged,
}: {
  mode: "create" | "edit";
  product: ProductResponse | null;
  selectedFile: File | null;
  removalStaged: boolean;
}): string {
  if (selectedFile !== null) {
    return mode === "create"
      ? t("productImageSection.aNewImageIs")
      : t("productImageSection.aNewImageIs2");
  }

  if (removalStaged && product !== null) {
    return t("productImageSection.removalStaged", { fallback: removalFallback(product) });
  }

  if (product === null) {
    return t("productImageSection.noImageYetThe");
  }

  if (product.uploadedMediaId !== null) {
    return t("productImageSection.thisIsTheCurrent");
  }

  if (product.mediaKey === null) {
    return t("productImageSection.noImageYetThe");
  }

  return hasCuratedMedia(product.mediaKey)
    ? t("productImageSection.curated", { key: product.mediaKey })
    : t("productImageSection.noAsset", { key: product.mediaKey });
}

function removalFallback(product: ProductResponse): string {
  if (product.mediaKey === null) {
    return t("productImageSection.placeholder");
  }

  return hasCuratedMedia(product.mediaKey)
    ? t("productImageSection.fallbackCurated", { key: product.mediaKey })
    : t("productImageSection.fallbackNoAsset", { key: product.mediaKey });
}
