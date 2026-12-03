"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { invoicesApi, type InvoiceDetail } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { downloadInvoicePdf, invoiceNumber, rupiah } from "@/lib/invoicePdf";

import { Badge } from "./Primitives";

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  return new Date(value).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AdminInvoicePage({ invoiceId }: { invoiceId: string }) {
  const { accessToken: token } = useAuth();
  const toast = useToast();
  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const sheetRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    invoicesApi
      .detail(token, invoiceId)
      .then((data) => {
        if (!cancelled) {
          setInvoice(data);
          setError(null);
        }
      })
      .catch((caught: any) => {
        if (!cancelled) setError(caught?.message ?? "Failed to load invoice.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, invoiceId]);

  async function handleDownload() {
    if (!invoice || !sheetRef.current) return;
    setDownloading(true);
    try {
      await downloadInvoicePdf(sheetRef.current, invoice);
      toast.success("Invoice PDF downloaded.");
    } catch {
      toast.error("Failed to generate the invoice PDF.");
    } finally {
      setDownloading(false);
    }
  }

  const number = invoice
    ? invoiceNumber(invoice.id, invoice.issuedAt)
    : invoiceNumber(invoiceId);
  const breakdown = invoice?.breakdown ?? null;
  const planName = invoice?.plan?.name ?? "Subscription";
  const quantity = breakdown ? breakdown.students * breakdown.months : 1;

  return (
    <RequireAuth role="ADMIN">
      <div className="min-h-dvh bg-alt px-4 py-8 sm:px-8 print:bg-white print:p-0">
        <style>{`
          @media print {
            @page { size: A4; margin: 12mm; }
            body { background: #ffffff !important; }
            .no-print { display: none !important; }
            #invoice-sheet {
              border: 0 !important;
              border-radius: 0 !important;
              box-shadow: none !important;
              padding: 0 !important;
              max-width: none !important;
            }
          }
        `}</style>

        <div className="mx-auto max-w-3xl">
          <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/app/payments"
              className="btn btn-o inline-flex items-center gap-2 px-3 py-2 text-xs"
            >
              <Icon name="chev" className="h-3.5 w-3.5 rotate-90" />
              Back to payments
            </Link>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                disabled={!invoice}
                className="btn btn-o inline-flex items-center gap-2 px-3 py-2 text-xs disabled:opacity-60"
              >
                <Icon name="file" className="h-3.5 w-3.5" />
                Print invoice
              </button>
              <button
                type="button"
                onClick={() => void handleDownload()}
                disabled={!invoice || downloading}
                className="btn btn-p inline-flex items-center gap-2 px-3 py-2 text-xs disabled:opacity-60"
              >
                <Icon name="download" className="h-3.5 w-3.5" />
                {downloading ? "Preparing…" : "Download PDF"}
              </button>
            </div>
          </div>

          {loading ? (
            <p className="panel rounded-2xl p-8 text-center text-sm text-mute">
              Loading invoice…
            </p>
          ) : error || !invoice ? (
            <div className="panel rounded-2xl p-8 text-center">
              <p className="text-sm text-red-500">
                {error ?? "Invoice not found."}
              </p>
              <Link
                href="/app/payments"
                className="btn btn-o mt-4 inline-flex px-3 py-2 text-xs"
              >
                Back to payments
              </Link>
            </div>
          ) : (
            <article
              id="invoice-sheet"
              ref={sheetRef}
              className="rounded-3xl border border-line bg-surface p-6 sm:p-10"
            >
              <header className="flex flex-wrap items-start justify-between gap-6">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand text-onb">
                    <Icon name="book" className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="f text-lg font-extrabold leading-tight">
                      LerniaLMS
                    </p>
                    <p className="text-[11px] text-mute">
                      Neat online learning for every institution
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-mute">
                    Invoice
                  </p>
                  <p className="f mt-1 text-lg font-bold">{number}</p>
                  <div className="mt-2 flex justify-end">
                    <Badge
                      tone={invoice.status === "PAID" ? "green" : "sun"}
                    >
                      {invoice.status === "PAID" ? "Paid" : invoice.status}
                    </Badge>
                  </div>
                </div>
              </header>

              <div className="my-7 h-px bg-line" />

              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-mute">
                    Billed to
                  </p>
                  <p className="mt-2 text-base font-bold">
                    {invoice.school.name}
                  </p>
                  <p className="text-sm text-mute">{invoice.school.slug}</p>
                </div>

                <dl className="grid gap-2 text-sm sm:justify-self-end sm:text-right">
                  <div className="flex gap-6 sm:justify-end">
                    <dt className="text-mute">Issued</dt>
                    <dd className="font-semibold">
                      {formatDate(invoice.issuedAt)}
                    </dd>
                  </div>
                  <div className="flex gap-6 sm:justify-end">
                    <dt className="text-mute">Paid</dt>
                    <dd className="font-semibold">
                      {formatDate(invoice.paidAt)}
                    </dd>
                  </div>
                  <div className="flex gap-6 sm:justify-end">
                    <dt className="text-mute">Reference</dt>
                    <dd className="font-mono text-xs font-semibold">
                      {invoice.order?.orderId ?? number}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-8 overflow-hidden rounded-xl border border-line">
                <table className="w-full text-sm">
                  <thead className="bg-alt text-left text-[11px] uppercase tracking-wide text-mute">
                    <tr>
                      <th className="px-4 py-3 font-bold">Description</th>
                      <th className="px-3 py-3 text-right font-bold">Qty</th>
                      <th className="px-3 py-3 text-right font-bold">
                        Unit price
                      </th>
                      <th className="px-4 py-3 text-right font-bold">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-t border-line">
                      <td className="px-4 py-4">
                        <p className="font-semibold">{planName}</p>
                        <p className="mt-0.5 text-xs text-mute">
                          {breakdown
                            ? `${breakdown.students} student${
                                breakdown.students === 1 ? "" : "s"
                              } × ${breakdown.months} month${
                                breakdown.months === 1 ? "" : "s"
                              }`
                            : "Plan subscription payment"}
                        </p>
                      </td>
                      <td className="px-3 py-4 text-right">{quantity}</td>
                      <td className="px-3 py-4 text-right">
                        {rupiah(breakdown?.unitPrice ?? invoice.amount)}
                      </td>
                      <td className="px-4 py-4 text-right font-semibold">
                        {rupiah(breakdown?.subtotal ?? invoice.amount)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-6 flex justify-end">
                <dl className="grid w-full max-w-xs gap-2 text-sm">
                  {breakdown ? (
                    <>
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-mute">Subtotal</dt>
                        <dd className="font-semibold">
                          {rupiah(breakdown.subtotal)}
                        </dd>
                      </div>
                      {breakdown.discount > 0 ? (
                        <div className="flex items-center justify-between gap-4">
                          <dt className="text-mute">Discount</dt>
                          <dd className="font-semibold text-brand">
                            −{rupiah(breakdown.discount)}
                          </dd>
                        </div>
                      ) : null}
                      {breakdown.tax > 0 ? (
                        <div className="flex items-center justify-between gap-4">
                          <dt className="text-mute">Tax</dt>
                          <dd className="font-semibold">
                            +{rupiah(breakdown.tax)}
                          </dd>
                        </div>
                      ) : null}
                    </>
                  ) : null}
                  <div className="mt-1 flex items-center justify-between gap-4 border-t border-line pt-3">
                    <dt className="text-base font-bold">Total</dt>
                    <dd className="f text-lg font-bold text-brand">
                      {rupiah(invoice.amount)}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-8 rounded-xl bg-alt px-4 py-3 text-xs text-mute">
                <p>
                  Payment status:{" "}
                  <span className="font-semibold text-ink">
                    {invoice.status === "PAID" ? "Paid" : invoice.status}
                  </span>
                  {invoice.paidAt
                    ? ` · ${formatDateTime(invoice.paidAt)}`
                    : ""}
                </p>
                <p className="mt-1">
                  This invoice was generated automatically by the LerniaLMS
                  billing system.
                </p>
              </div>

              <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-5 text-xs text-mute">
                <p className="font-semibold text-ink">
                  Thank you for choosing LerniaLMS.
                </p>
                <p>lernialms.com</p>
              </footer>
            </article>
          )}
        </div>
      </div>
    </RequireAuth>
  );
}
