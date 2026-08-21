(() => {
  window.__btRuntimeBridge = "v3";

  const markReady = () => {
    const root = document.getElementById("dc-root");
    if (!root || !root.firstElementChild) return false;
    document.documentElement.classList.add("dc-ready");
    document.getElementById("dc-prerender")?.remove();
    return true;
  };

  let attempts = 0;
  const stop = () => {
    observer.disconnect();
    clearInterval(timer);
  };
  const observer = new MutationObserver(() => {
    if (markReady()) stop();
  });
  const timer = setInterval(() => {
    attempts += 1;
    if (markReady() || attempts >= 400) stop();
  }, 25);

  observer.observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener("DOMContentLoaded", markReady, { once: true });
  if (markReady()) stop();
})();
