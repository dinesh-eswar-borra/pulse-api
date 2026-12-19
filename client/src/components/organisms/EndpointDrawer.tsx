import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { X, Globe, ShieldCheck } from "lucide-react";
import { Button } from "../atoms/Button";
import { endpointApi } from "../../services/endpoints";
import { getErrorMessage } from "../../services/api";
import type { Endpoint, EndpointInput } from "../../types";

interface Props {
  endpoint?: Endpoint;
  onClose: () => void;
  onSaved: () => void;
}

export function EndpointDrawer({
  endpoint,
  onClose,
  onSaved,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);

  const [name, setName] = useState(endpoint?.name ?? "");
  const [url, setUrl] = useState(endpoint?.url ?? "");
  const [description, setDescription] = useState(
    endpoint?.description ?? ""
  );
  const [interval, setInterval] = useState<1 | 5 | 15>(
    endpoint?.intervalMinutes ?? 5
  );

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    let confirmUrlChange = false;

    if (endpoint && endpoint.url !== url.trim()) {
      confirmUrlChange = window.confirm(
        "Changing the URL will permanently clear its previous monitoring history. Continue?"
      );

      if (!confirmUrlChange) return;
    }

    const input: EndpointInput = {
      name: name.trim(),
      url: url.trim(),
      description: description.trim(),
      intervalMinutes: interval,
    };

    setBusy(true);

    try {
      if (endpoint) {
        await endpointApi.update(endpoint._id, {
          ...input,
          confirmUrlChange,
        });
      } else {
        await endpointApi.create(input);
      }

      onSaved();
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="drawer"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      aria-labelledby="drawer-title"
    >
      <div className="flex h-full flex-col">
        <header className="flex items-start justify-between border-b border-line p-6">
          <div>
            <div className="mb-4 inline-flex rounded-lg bg-accent-soft p-3 text-accent">
              <Globe size={22} />
            </div>
            <h2 id="drawer-title" className="text-2xl font-semibold">
              {endpoint ? "Edit endpoint" : "Add endpoint"}
            </h2>
            <p className="mt-2 text-sm text-muted">
              Configure API availability monitoring.
            </p>
          </div>

          <button
            className="p-2 text-muted"
            aria-label="Close drawer"
            disabled={busy}
            onClick={onClose}
          >
            <X size={21} />
          </button>
        </header>

        <form onSubmit={submit} className="flex flex-1 flex-col overflow-y-auto">
          <div className="space-y-5 p-6">
            {error && (
              <p role="alert" className="rounded-lg border border-danger/30 p-3 text-danger">
                {error}
              </p>
            )}

            <label className="block">
              <span className="mb-2 block font-medium">Endpoint name</span>
              <input
                autoFocus
                required
                minLength={2}
                maxLength={100}
                className="dashboard-input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Authentication API"
              />
            </label>

            <label className="block">
              <span className="mb-2 block font-medium">Endpoint URL</span>
              <input
                required
                type="url"
                maxLength={2048}
                className="dashboard-input font-mono text-xs"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://api.example.com/health"
              />
            </label>

            <label className="block">
              <span className="mb-2 block font-medium">Description</span>
              <textarea
                rows={3}
                maxLength={500}
                className="dashboard-input resize-y"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Optional description"
              />
            </label>

            <label className="block">
              <span className="mb-2 block font-medium">Monitoring interval</span>
              <select
                className="dashboard-input"
                value={interval}
                onChange={(event) =>
                  setInterval(Number(event.target.value) as 1 | 5 | 15)
                }
              >
                <option value={1}>Every minute</option>
                <option value={5}>Every 5 minutes</option>
                <option value={15}>Every 15 minutes</option>
              </select>
            </label>

            <div className="glass-panel flex gap-3 p-4 text-xs leading-5 text-muted">
              <ShieldCheck size={18} className="shrink-0 text-accent" />
              Only monitor public APIs you are authorized to access.
              Never include passwords or API keys in monitored URLs.
            </div>
          </div>

          <footer className="mt-auto flex gap-3 border-t border-line p-6">
            <Button
              variant="secondary"
              type="button"
              disabled={busy}
              onClick={onClose}
            >
              Cancel
            </Button>

            <Button type="submit" loading={busy} className="flex-1">
              {endpoint ? "Save changes" : "Create monitor"}
            </Button>
          </footer>
        </form>
      </div>
    </dialog>
  );
}
