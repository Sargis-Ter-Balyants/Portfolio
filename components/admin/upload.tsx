"use client";
import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { UploadCloud } from "lucide-react";

export function Upload({
  assets,
}: {
  assets: { id: string; label: string }[];
}) {
  const [file, setFile] = useState<File | null>(null);
  const [label, setLabel] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const choose = (next: File | null) => {
    setFile(next);
    if (next && !label) setLabel(next.name);
  };
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || progress !== null) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    data.set("file", file);
    setProgress(0);
    setMessage("Uploading…");
    setFailed(false);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/admin/media");
    xhr.responseType = "json";
    xhr.timeout = 45_000;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable)
        setProgress(Math.round((event.loaded / event.total) * 100));
    };
    const fail = (detail: string) => {
      setMessage(detail);
      setFailed(true);
      setProgress(null);
    };
    xhr.onerror = () =>
      fail("Upload failed. Check your connection and try again.");
    xhr.ontimeout = () => fail("The upload timed out. Try again.");
    xhr.onload = () => {
      if (xhr.status === 201) {
        form.reset();
        setProgress(null);
        setFile(null);
        setLabel("");
        setMessage("File saved.");
        router.refresh();
      } else {
        const detail =
          typeof xhr.response?.error === "string" ? xhr.response.error : "";
        fail(
          xhr.status === 413
            ? "The file is too large."
            : xhr.status === 503
              ? "Media storage is temporarily unavailable. Try again."
              : detail.includes(" ")
                ? detail
                : "Upload failed. Check the file type, size, and alternative text.",
        );
      }
    };
    xhr.send(data);
  }
  return (
    <form className="upload-form" onSubmit={submit}>
      <div
        className="dropzone"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          if (progress === null) choose(event.dataTransfer.files[0] ?? null);
        }}
      >
        <label>
          <UploadCloud size={20} aria-hidden />
          Choose or drop a file
          <input
            ref={input}
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.pdf"
            onChange={(event) => choose(event.target.files?.[0] ?? null)}
            disabled={progress !== null}
          />
        </label>
        {file && <p className="muted">{file.name}</p>}
        <p className="muted">PNG, JPEG, WebP, or PDF. Maximum 3.9 MB.</p>
      </div>
      <label>
        Asset name
        <input
          name="label"
          value={label}
          required
          maxLength={180}
          onChange={(event) => setLabel(event.target.value)}
        />
      </label>
      <div className="editor-fields grid">
        <label>
          Alternative text in English
          <input name="altEn" maxLength={180} />
        </label>
        <label>
          Alternative text in Armenian
          <input name="altAm" lang="hy" maxLength={180} />
        </label>
      </div>
      <label>
        Replace existing asset
        <select name="replace">
          <option value="">Create a new asset</option>
          {assets.map(({ id, label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        className="button primary"
        disabled={!file || progress !== null}
      >
        Upload file
      </button>
      {progress !== null && (
        <progress aria-label="Upload progress" value={progress} max={100} />
      )}
      <p className={failed ? "field-error" : "success-text"} role="status">
        {message}
      </p>
    </form>
  );
}
