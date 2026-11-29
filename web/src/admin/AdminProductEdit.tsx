import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  getProduct,
  removeProductMedia,
  updateProduct,
  uploadProductMedia,
  type ProductResponse,
} from "../catalog/catalogApi";
import ProductFields, {
  categoryToSend,
  stockToSend,
  validateProductFields,
  type ProductFieldError,
  type ProductFieldValues,
} from "./ProductFields";
import ProductGallerySection from "./ProductGallerySection";
import ProductImageSection from "./ProductImageSection";
import ProductVariantsSection from "./ProductVariantsSection";
import {
  rowsFrom,
  rowsToRequest,
  validateRows,
  type VariantRow,
  type VariantRowError,
} from "./variantRows";
import useFilePreview from "./useFilePreview";
import Button from "../ui/Button";
import StatusMessage from "../ui/StatusMessage";
import {
  adminLoadErrorMessage,
  adminMediaErrorMessage,
  adminSaveErrorMessage,
  isNetworkError,
} from "./messages";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

type MediaOperation = { kind: "upload"; file: File } | { kind: "remove" };

export default function AdminProductEdit({ productId }: { productId: string }) {
  useLanguage();
  const [product, setProduct] = useState<ProductResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [values, setValues] = useState<ProductFieldValues>({
    name: "",
    description: "",
    price: "",
  });
  const [variantRows, setVariantRows] = useState<VariantRow[]>([]);
  const [variantError, setVariantError] = useState<VariantRowError | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const previewUrl = useFilePreview(selectedFile);
  const [removalStaged, setRemovalStaged] = useState(false);
  const [fieldError, setFieldError] = useState<ProductFieldError | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [mediaMessage, setMediaMessage] = useState<string | null>(null);
  const [uncertainMessage, setUncertainMessage] = useState<string | null>(null);
  const [pendingMedia, setPendingMedia] = useState<MediaOperation | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    void loadProduct();
  }, [productId]);

  // Rows follow the saved variants; a change that leaves them alone (such as a gallery edit) keeps unsaved rows.
  const savedVariants = JSON.stringify(product?.variants ?? []);
  useEffect(() => {
    setVariantRows(rowsFrom(product?.variants));
    setVariantError(null);
  }, [savedVariants]);

  useEffect(() => {
    if (variantError !== null) {
      const row = variantRows.find((candidate) => candidate.key === variantError.key);
      const suffix = variantError.field === "priceDelta" ? "delta" : variantError.field;
      document.getElementById(`admin-variant-${row?.key}-${suffix}`)?.focus();
    }
  }, [variantError]);

  useEffect(() => {
    if (fieldError !== null) {
      document.getElementById(`admin-edit-${fieldError.field}`)?.focus();
    }
  }, [fieldError]);

  useEffect(() => {
    if (successMessage !== null) {
      successRef.current?.focus();
    } else if (saveError !== null || mediaMessage !== null || uncertainMessage !== null) {
      submitRef.current?.focus();
    }
  }, [successMessage, saveError, mediaMessage, uncertainMessage]);

  async function loadProduct() {
    setIsLoading(true);
    setLoadError(null);
    resetTransientState();

    try {
      const loaded = await getProduct(productId);
      setProduct(loaded);
      setValues({
        name: loaded.name,
        description: loaded.description,
        price: String(loaded.price),
        stock: loaded.stock === undefined ? "" : String(loaded.stock),
        category: loaded.category ?? "",
      });
    } catch (caughtError) {
      setLoadError(adminLoadErrorMessage(caughtError));
    } finally {
      setIsLoading(false);
    }
  }

  function resetTransientState() {
    setSelectedFile(null);
    setRemovalStaged(false);
    setPendingMedia(null);
    setFieldError(null);
    setSaveError(null);
    setMediaMessage(null);
    setUncertainMessage(null);
    setSuccessMessage(null);
  }

  async function tryGetProduct(): Promise<ProductResponse | null> {
    try {
      return await getProduct(productId);
    } catch {
      return null;
    }
  }

  function fieldsMatch(saved: ProductResponse, submitted: ProductFieldValues): boolean {
    return (
      saved.name === submitted.name &&
      saved.description === submitted.description &&
      saved.price === Number(submitted.price) &&
      (saved.category ?? "") === (submitted.category ?? "")
    );
  }

  function mediaApplied(
    reconciled: ProductResponse,
    operation: MediaOperation,
    previous: ProductResponse,
  ): boolean {
    return operation.kind === "upload"
      ? reconciled.uploadedMediaId !== null &&
          reconciled.uploadedMediaId !== previous.uploadedMediaId
      : reconciled.uploadedMediaId === null;
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSaving || product === null) {
      return;
    }

    const submitted = { ...values };
    const validation = validateProductFields(submitted);

    if (validation !== null) {
      setFieldError(validation);
      return;
    }

    const problem =
      product.variants === undefined ? null : validateRows(variantRows, Number(submitted.price));
    setVariantError(problem);

    if (problem !== null) {
      return;
    }

    setFieldError(null);

    if (pendingMedia !== null && fieldsMatch(product, submitted)) {
      await applyMedia(pendingMedia, product);
      return;
    }

    const operation: MediaOperation | null =
      selectedFile !== null
        ? { kind: "upload", file: selectedFile }
        : removalStaged
          ? { kind: "remove" }
          : null;

    setIsSaving(true);
    setSaveError(null);
    setMediaMessage(null);
    setUncertainMessage(null);
    setSuccessMessage(null);

    let saved: ProductResponse;

    try {
      saved = await updateProduct(productId, {
        name: submitted.name,
        description: submitted.description,
        price: Number(submitted.price),
        mediaKey: product.mediaKey,
        category: categoryToSend(submitted),
        ...(product.variants === undefined ? {} : { variants: rowsToRequest(variantRows) }),
        ...(stockToSend(submitted) === undefined ? {} : { stock: stockToSend(submitted) }),
      });
    } catch (caughtError) {
      if (isNetworkError(caughtError)) {
        const reconciled = await tryGetProduct();

        if (reconciled !== null && fieldsMatch(reconciled, submitted)) {
          saved = reconciled;
        } else {
          setUncertainMessage(t("adminProductEdit.theProductServiceCould"));
          setIsSaving(false);
          return;
        }
      } else {
        setSaveError(adminSaveErrorMessage(caughtError));
        setIsSaving(false);
        return;
      }
    }

    setProduct(saved);
    setValues({
      name: saved.name,
      description: saved.description,
      price: String(saved.price),
      stock: saved.stock === undefined ? "" : String(saved.stock),
      category: saved.category ?? "",
    });

    if (operation === null) {
      setIsSaving(false);
      setSuccessMessage(t("adminProductEdit.saved", { name: saved.name }));
      return;
    }

    await applyMedia(operation, saved);
  }

  async function applyMedia(operation: MediaOperation, previous: ProductResponse) {
    setIsSaving(true);
    setSaveError(null);
    setMediaMessage(null);
    setUncertainMessage(null);
    setSuccessMessage(null);
    setPendingMedia(operation);

    try {
      if (operation.kind === "upload") {
        const updated = await uploadProductMedia(productId, operation.file);
        setProduct(updated);
        setValues({
          name: updated.name,
          description: updated.description,
          price: String(updated.price),
          stock: updated.stock === undefined ? "" : String(updated.stock),
          category: updated.category ?? "",
        });
        setSelectedFile(null);
        setRemovalStaged(false);
        setPendingMedia(null);
        setSuccessMessage(t("adminProductEdit.saved", { name: updated.name }));
      } else {
        await removeProductMedia(productId);
        const reconciled = await tryGetProduct();
        const next = reconciled ?? { ...previous, uploadedMediaId: null };
        setProduct(next);
        setValues({
          name: next.name,
          description: next.description,
          price: String(next.price),
          stock: next.stock === undefined ? "" : String(next.stock),
          category: next.category ?? "",
        });
        setRemovalStaged(false);
        setPendingMedia(null);
        setSuccessMessage(t("adminProductEdit.saved", { name: next.name }));
      }
    } catch (caughtError) {
      if (isNetworkError(caughtError)) {
        const reconciled = await tryGetProduct();

        if (reconciled !== null && mediaApplied(reconciled, operation, previous)) {
          setProduct(reconciled);
          setValues({
            name: reconciled.name,
            description: reconciled.description,
            price: String(reconciled.price),
            stock: reconciled.stock === undefined ? "" : String(reconciled.stock),
            category: reconciled.category ?? "",
          });
          setSelectedFile(null);
          setRemovalStaged(false);
          setPendingMedia(null);
          setSuccessMessage(t("adminProductEdit.saved", { name: reconciled.name }));
        } else if (reconciled !== null) {
          setProduct(reconciled);
          setMediaMessage(t("adminProductEdit.theProductDetailsWere"));
        } else {
          setUncertainMessage(t("adminProductEdit.theProductDetailsWere2"));
        }
      } else {
        setMediaMessage(
          t(
            operation.kind === "upload"
              ? "adminProductEdit.savedImageUploadFailed"
              : "adminProductEdit.savedImageRemoveFailed",
            { detail: adminMediaErrorMessage(caughtError) },
          ),
        );
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function reconcileEdit() {
    if (product === null) {
      return;
    }

    setIsSaving(true);
    setSaveError(null);

    const reconciled = await tryGetProduct();
    setIsSaving(false);

    if (reconciled === null) {
      setUncertainMessage(t("adminProductEdit.theProductCouldNot"));
      return;
    }

    setProduct(reconciled);
    setValues({
      name: reconciled.name,
      description: reconciled.description,
      price: String(reconciled.price),
      stock: reconciled.stock === undefined ? "" : String(reconciled.stock),
      category: reconciled.category ?? "",
    });
    setUncertainMessage(null);
    setMediaMessage(null);

    if (pendingMedia !== null && mediaApplied(reconciled, pendingMedia, product)) {
      setPendingMedia(null);
      setSelectedFile(null);
      setRemovalStaged(false);
      setSuccessMessage(t("adminProductEdit.saved", { name: reconciled.name }));
    } else if (pendingMedia !== null) {
      setMediaMessage(t("adminProductEdit.theImageChangeIs"));
    }
  }

  function selectReplacementFile(file: File | null) {
    setSelectedFile(file);
    setRemovalStaged(false);
    setMediaMessage(null);
    setUncertainMessage(null);
    setPendingMedia((current) => {
      if (current === null) {
        return null;
      }

      return file === null ? null : { kind: "upload", file };
    });
  }

  function clearSelectedFile() {
    setSelectedFile(null);
    setMediaMessage(null);
    setUncertainMessage(null);
    setPendingMedia((current) => (current?.kind === "upload" ? null : current));
  }

  function undoStagedRemoval() {
    setRemovalStaged(false);
    setMediaMessage(null);
    setUncertainMessage(null);
    setPendingMedia((current) => (current?.kind === "remove" ? null : current));
  }

  function discardImageChange() {
    if (product === null) {
      return;
    }

    setPendingMedia(null);
    setSelectedFile(null);
    setRemovalStaged(false);
    setMediaMessage(null);
    setUncertainMessage(null);
    setValues({
      name: product.name,
      description: product.description,
      price: String(product.price),
      stock: product.stock === undefined ? "" : String(product.stock),
      category: product.category ?? "",
    });
  }

  if (isLoading) {
    return (
      <section className="mx-auto grid w-full max-w-3xl gap-6" aria-labelledby="admin-edit-heading">
        <h1
          id="admin-edit-heading"
          className="text-[clamp(1.75rem,3.5vw,2.5rem)] leading-[1.1] tracking-[-0.03em] text-ink"
        >
          {t("adminProductEdit.editProduct")}
        </h1>
        <StatusMessage tone="neutral">{t("adminProductEdit.loadingProduct")}</StatusMessage>
      </section>
    );
  }

  if (loadError !== null || product === null) {
    return (
      <section className="mx-auto grid w-full max-w-3xl gap-6" aria-labelledby="admin-edit-heading">
        <h1
          id="admin-edit-heading"
          className="text-[clamp(1.75rem,3.5vw,2.5rem)] leading-[1.1] tracking-[-0.03em] text-ink"
        >
          {t("adminProductEdit.editProduct")}
        </h1>
        <StatusMessage tone="error">
          {loadError ?? t("adminProductEdit.thisProductCouldNot")}
        </StatusMessage>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => void loadProduct()} disabled={isLoading}>
            {t("adminProductEdit.retryProduct")}
          </Button>
          <a
            className="self-center text-sm font-bold text-brand-dark underline decoration-brand decoration-2 underline-offset-4"
            href="/admin/products"
          >
            {t("adminProductEdit.backToProductList")}
          </a>
        </div>
      </section>
    );
  }

  const submitLabel =
    pendingMedia === null
      ? t("adminProductEdit.saveChanges")
      : pendingMedia.kind === "upload"
        ? t("adminProductEdit.retryImageUpload")
        : t("adminProductEdit.retryImageRemoval");

  return (
    <section className="mx-auto grid w-full max-w-3xl gap-6" aria-labelledby="admin-edit-heading">
      <div className="grid gap-1.5">
        <p className="font-mono text-[0.75rem] font-medium uppercase tracking-[0.14em] text-muted">
          {t("adminProductEdit.admin")}
        </p>
        <h1
          id="admin-edit-heading"
          className="text-[clamp(1.75rem,3.5vw,2.5rem)] leading-[1.1] tracking-[-0.03em] text-ink"
        >
          {t("adminProductEdit.editProduct")}
        </h1>
        <p className="max-w-prose text-muted">{t("adminProductEdit.updateProductDetailsAnd")}</p>
      </div>
      <a
        className="inline-flex min-h-11 items-center justify-center justify-self-start rounded-sm border-[1.5px] border-ink bg-surface px-4 py-2.5 font-mono text-[0.8rem] font-semibold uppercase tracking-[0.06em] text-ink no-underline hover:bg-ink hover:text-canvas"
        href="/admin/products"
      >
        <span aria-hidden="true">&#8592;</span> {t("adminProductEdit.backToList")}
      </a>

      {successMessage !== null ? (
        <div ref={successRef} tabIndex={-1}>
          <StatusMessage tone="success">{successMessage}</StatusMessage>
        </div>
      ) : null}

      <form className="grid gap-6" onSubmit={handleSave} aria-busy={isSaving} noValidate>
        <div className="grid gap-4 rounded-sm border-[1.5px] border-ink bg-surface p-5">
          <h2 className="text-lg leading-[1.15] text-ink">
            {t("adminProductEdit.productDetails")}
          </h2>
          <ProductFields
            idPrefix="admin-edit"
            values={values}
            onChange={setValues}
            error={fieldError}
            disabled={isSaving}
          />
        </div>
        {product.variants !== undefined ? (
          <ProductVariantsSection
            rows={variantRows}
            onChange={setVariantRows}
            error={variantError}
            disabled={isSaving}
          />
        ) : null}
        <ProductImageSection
          idPrefix="admin-edit"
          mode="edit"
          product={product}
          name={values.name}
          selectedFile={selectedFile}
          previewUrl={previewUrl}
          removalStaged={removalStaged}
          isBusy={isSaving}
          onSelectFile={selectReplacementFile}
          onClearSelection={clearSelectedFile}
          onStageRemoval={() => {
            setRemovalStaged(true);
            setMediaMessage(null);
          }}
          onUndoRemoval={undoStagedRemoval}
        />
        {saveError !== null ? <StatusMessage tone="error">{saveError}</StatusMessage> : null}
        {mediaMessage !== null ? <StatusMessage tone="error">{mediaMessage}</StatusMessage> : null}
        {uncertainMessage !== null ? (
          <StatusMessage tone="error">{uncertainMessage}</StatusMessage>
        ) : null}
        {pendingMedia !== null ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void reconcileEdit()} disabled={isSaving}>
              {t("adminProductEdit.reloadProduct")}
            </Button>
            <Button variant="quiet" onClick={discardImageChange} disabled={isSaving}>
              {t("adminProductEdit.discardImageChange")}
            </Button>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <Button ref={submitRef} type="submit" disabled={isSaving}>
            {isSaving ? t("adminProductEdit.savingChanges") : submitLabel}
          </Button>
          <a
            className="text-sm font-bold text-brand-dark underline decoration-brand decoration-2 underline-offset-4"
            href="/admin/products"
          >
            {t("adminProductEdit.cancel")}
          </a>
        </div>
      </form>
      {product !== null ? <ProductGallerySection product={product} onChange={setProduct} /> : null}
    </section>
  );
}
