import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  createProduct,
  getProduct,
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
import ProductImageSection from "./ProductImageSection";
import useFilePreview from "./useFilePreview";
import Button from "../ui/Button";
import StatusMessage from "../ui/StatusMessage";
import { adminMediaErrorMessage, adminSaveErrorMessage, isNetworkError } from "./messages";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

const backLinkClassName =
  "inline-flex min-h-11 items-center justify-center justify-self-start rounded-sm border-[1.5px] border-ink bg-surface px-4 py-2.5 font-mono text-[0.8rem] font-semibold uppercase tracking-[0.06em] text-ink no-underline hover:bg-ink hover:text-canvas";

type PostCreateImageState =
  | { kind: "none" }
  | { kind: "ready" }
  | { kind: "uploaded" }
  | { kind: "failed"; message: string }
  | { kind: "unknown" };

export default function AdminProductCreate() {
  useLanguage();
  const [values, setValues] = useState<ProductFieldValues>({
    name: "",
    description: "",
    price: "",
    stock: "25",
    category: "",
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const previewUrl = useFilePreview(selectedFile);
  const [fieldError, setFieldError] = useState<ProductFieldError | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createResultUnknown, setCreateResultUnknown] = useState(false);
  const [createdProduct, setCreatedProduct] = useState<ProductResponse | null>(null);
  const [imageState, setImageState] = useState<PostCreateImageState>({ kind: "none" });
  const [isUploading, setIsUploading] = useState(false);
  const [isReconciling, setIsReconciling] = useState(false);
  const completionHeadingRef = useRef<HTMLHeadingElement>(null);
  const submitButtonRef = useRef<HTMLButtonElement>(null);
  const isBusy = isCreating || isUploading || isReconciling;
  const hasPendingMedia =
    imageState.kind === "ready" || imageState.kind === "failed" || imageState.kind === "unknown";

  useEffect(() => {
    if (fieldError !== null) {
      document.getElementById(`admin-create-${fieldError.field}`)?.focus();
    }
  }, [fieldError]);

  useEffect(() => {
    if (createdProduct === null) {
      return;
    }

    if (hasPendingMedia) {
      document.getElementById("admin-create-media-file")?.focus();
    } else {
      completionHeadingRef.current?.focus();
    }
  }, [createdProduct, hasPendingMedia]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isBusy) {
      return;
    }

    if (createdProduct !== null) {
      await uploadSelectedImage(createdProduct, selectedFile);
      return;
    }

    const validation = validateProductFields(values);

    if (validation !== null) {
      setFieldError(validation);
      return;
    }

    setFieldError(null);
    setIsCreating(true);
    setCreateError(null);
    setCreateResultUnknown(false);

    try {
      const created = await createProduct({
        name: values.name,
        description: values.description,
        price: Number(values.price),
        mediaKey: null,
        category: categoryToSend(values),
        ...stockField(values),
      });
      setCreatedProduct(created);
      setIsCreating(false);

      if (selectedFile !== null) {
        setImageState({ kind: "ready" });
        await uploadSelectedImage(created, selectedFile);
      }
    } catch (caughtError) {
      setIsCreating(false);

      if (isNetworkError(caughtError)) {
        setCreateResultUnknown(true);
      } else {
        setCreateError(adminSaveErrorMessage(caughtError));
        submitButtonRef.current?.focus();
      }
    }
  }

  async function uploadSelectedImage(created: ProductResponse, file: File | null) {
    if (file === null) {
      return;
    }

    setIsUploading(true);

    try {
      const updated = await uploadProductMedia(created.id, file);
      setCreatedProduct(updated);
      setSelectedFile(null);
      setImageState({ kind: "uploaded" });
    } catch (caughtError) {
      if (isNetworkError(caughtError)) {
        setIsReconciling(true);
        try {
          const current = await getProduct(created.id);
          setCreatedProduct(current);

          if (current.uploadedMediaId !== null) {
            setSelectedFile(null);
            setImageState({ kind: "uploaded" });
          } else {
            setImageState({
              kind: "failed",
              message: t("adminProductCreate.theUploadCouldNot"),
            });
          }
        } catch {
          setImageState({ kind: "unknown" });
        } finally {
          setIsReconciling(false);
        }
      } else {
        setImageState({ kind: "failed", message: adminMediaErrorMessage(caughtError) });
      }
    } finally {
      setIsUploading(false);
    }
  }

  async function reconcileCreatedProduct() {
    if (createdProduct === null) {
      return;
    }

    setIsReconciling(true);

    try {
      const current = await getProduct(createdProduct.id);
      setCreatedProduct(current);

      if (current.uploadedMediaId !== null) {
        setSelectedFile(null);
        setImageState({ kind: "uploaded" });
      } else {
        setImageState({
          kind: "failed",
          message: t("adminProductCreate.noUploadedImageWas"),
        });
      }
    } catch {
      setImageState({ kind: "unknown" });
    } finally {
      setIsReconciling(false);
    }
  }

  function selectFileInPendingPanel(file: File | null) {
    setSelectedFile(file);

    if (file !== null) {
      setImageState({ kind: "ready" });
    }
  }

  return (
    <section className="mx-auto grid w-full max-w-3xl gap-6" aria-labelledby="admin-create-heading">
      <div className="grid gap-1.5">
        <p className="font-mono text-[0.75rem] font-medium uppercase tracking-[0.14em] text-muted">
          {t("adminProductCreate.admin")}
        </p>
        <h1
          id="admin-create-heading"
          className="text-[clamp(1.75rem,3.5vw,2.5rem)] leading-[1.1] tracking-[-0.03em] text-ink"
        >
          {t("adminProductCreate.createProduct")}
        </h1>
        <p className="max-w-prose text-muted">{t("adminProductCreate.addAProductTo")}</p>
      </div>
      <a className={backLinkClassName} href="/admin/products">
        <span aria-hidden="true">&#8592;</span> {t("adminProductCreate.backToList")}
      </a>

      {createResultUnknown ? (
        <div className="grid gap-4 rounded-sm border border-danger bg-surface p-5">
          <h2 className="text-lg leading-[1.15] text-ink">
            {t("adminProductCreate.createResultUnknown")}
          </h2>
          <StatusMessage tone="error">
            {t("adminProductCreate.theProductServiceCould")}
          </StatusMessage>
          <a className={backLinkClassName} href="/admin/products">
            {t("adminProductCreate.goToProductList")}
          </a>
        </div>
      ) : createdProduct !== null ? (
        <div className="grid gap-4 rounded-sm border-[1.5px] border-ink bg-surface p-5">
          <h2 ref={completionHeadingRef} tabIndex={-1} className="text-lg leading-[1.15] text-ink">
            {hasPendingMedia
              ? t("adminProductCreate.productCreatedImageNot")
              : t("adminProductCreate.productCreated")}
          </h2>
          {imageState.kind === "uploaded" ? (
            <StatusMessage tone="success">
              {t("adminProductCreate.productCreatedWithIts")}
            </StatusMessage>
          ) : imageState.kind === "none" ? (
            <StatusMessage tone="success">
              {t("adminProductCreate.productCreatedWithoutAn")}
            </StatusMessage>
          ) : imageState.kind === "failed" ? (
            <StatusMessage tone="error">
              {t("adminProductCreate.imageUploadFailed", { detail: imageState.message })}
            </StatusMessage>
          ) : imageState.kind === "unknown" ? (
            <StatusMessage tone="error">
              {t("adminProductCreate.productCreatedTheImage")}
            </StatusMessage>
          ) : (
            <StatusMessage tone="pending">
              {selectedFile === null
                ? t("adminProductCreate.chooseAnImageTo")
                : t("adminProductCreate.theSelectedImageHas")}
            </StatusMessage>
          )}
          {hasPendingMedia ? (
            <>
              <ProductImageSection
                idPrefix="admin-create-media"
                mode="create"
                product={createdProduct}
                name={createdProduct.name}
                selectedFile={selectedFile}
                previewUrl={previewUrl}
                removalStaged={false}
                isBusy={isBusy}
                showRemoval={false}
                onSelectFile={selectFileInPendingPanel}
                onClearSelection={() => setSelectedFile(null)}
                onStageRemoval={() => {}}
                onUndoRemoval={() => {}}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={() => void uploadSelectedImage(createdProduct, selectedFile)}
                  disabled={isBusy || selectedFile === null}
                >
                  {isUploading
                    ? t("adminProductCreate.uploadingImage")
                    : t("adminProductCreate.retryImageUpload")}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => void reconcileCreatedProduct()}
                  disabled={isBusy}
                >
                  {isReconciling ? "Reloading..." : t("adminProductCreate.reloadProduct")}
                </Button>
              </div>
            </>
          ) : null}
          <a className={backLinkClassName} href="/admin/products">
            {t("adminProductCreate.goToProductList")}
          </a>
        </div>
      ) : (
        <form className="grid gap-6" onSubmit={handleSubmit} aria-busy={isBusy} noValidate>
          <div className="grid gap-4 rounded-sm border-[1.5px] border-ink bg-surface p-5">
            <h2 className="text-lg leading-[1.15] text-ink">
              {t("adminProductCreate.productDetails")}
            </h2>
            <ProductFields
              idPrefix="admin-create"
              values={values}
              onChange={setValues}
              error={fieldError}
              disabled={isBusy}
            />
          </div>
          <ProductImageSection
            idPrefix="admin-create"
            mode="create"
            product={null}
            name={values.name}
            selectedFile={selectedFile}
            previewUrl={previewUrl}
            removalStaged={false}
            isBusy={isBusy}
            showRemoval={false}
            onSelectFile={(file) => setSelectedFile(file)}
            onClearSelection={() => setSelectedFile(null)}
            onStageRemoval={() => {}}
            onUndoRemoval={() => {}}
          />
          {createError !== null ? <StatusMessage tone="error">{createError}</StatusMessage> : null}
          <div className="flex flex-wrap items-center gap-3">
            <Button ref={submitButtonRef} type="submit" disabled={isBusy}>
              {isCreating
                ? t("adminProductCreate.creatingProduct")
                : t("adminProductCreate.createProduct")}
            </Button>
            <a
              className="text-sm font-bold text-brand-dark underline decoration-brand decoration-2 underline-offset-4"
              href="/admin/products"
            >
              {t("adminProductCreate.cancel")}
            </a>
          </div>
        </form>
      )}
    </section>
  );
}

function stockField(values: ProductFieldValues): { stock?: number } {
  const stock = stockToSend(values);
  return stock === undefined ? {} : { stock };
}
