import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";

// Loads `path` on mount. `reload()` fetches again (e.g. after an admin change);
// the previous data stays available while the new request is in flight.
export default function useApi(path) {
  const [version, setVersion] = useState(0);
  const requestKey = `${path}#${version}`;
  const [result, setResult] = useState({ key: null, data: null, error: null });

  useEffect(() => {
    const controller = new AbortController();
    api(path, { signal: controller.signal })
      .then((data) => setResult({ key: requestKey, data, error: null }))
      .catch((error) => {
        if (error.name !== "AbortError") setResult({ key: requestKey, data: null, error });
      });
    return () => controller.abort();
  }, [path, requestKey]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const loading = result.key !== requestKey;
  return { data: result.data, error: loading ? null : result.error, loading, reload };
}
