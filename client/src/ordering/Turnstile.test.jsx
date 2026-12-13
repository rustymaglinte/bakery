import { afterEach, describe, expect, it, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import Turnstile from "./Turnstile";

afterEach(() => {
  delete window.turnstile;
  document.head.querySelectorAll("script").forEach((s) => s.remove());
});

describe("Turnstile widget", () => {
  it("renders with this site's key and the order action, and reports the token", async () => {
    const renderWidget = vi.fn((el, options) => {
      options.callback("token-123");
      return "widget-1";
    });
    const onToken = vi.fn();
    render(<Turnstile siteKey="site-key" onToken={onToken} onError={vi.fn()} />);

    // Simulate Cloudflare's script finishing loading
    window.turnstile = { render: renderWidget, remove: vi.fn(), reset: vi.fn() };
    const script = document.head.querySelector('script[src*="challenges.cloudflare.com"]');
    script.onload();

    await waitFor(() => expect(onToken).toHaveBeenCalledWith("token-123"));
    expect(renderWidget.mock.calls[0][1]).toMatchObject({ sitekey: "site-key", action: "order" });
  });
});
