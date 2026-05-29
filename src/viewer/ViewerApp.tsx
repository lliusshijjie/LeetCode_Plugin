import { useEffect, useState } from "react";
import { getFullscreenViewerPayload } from "../storage/fullscreenViewerStorage";
import type { DiffLine } from "../types";

type ViewerState = {
  mode: "code" | "diff";
  code: string;
  diffLines: DiffLine[];
};

export function ViewerApp() {
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState<ViewerState | undefined>();

  useEffect(() => {
    void loadPayload();
  }, []);

  async function loadPayload() {
    const payload = await getFullscreenViewerPayload();
    if (payload) {
      setState({
        mode: payload.mode,
        code: payload.code,
        diffLines: payload.diffLines
      });
    }
    setLoading(false);
  }

  return (
    <main className="viewer-shell">
      <section className="viewer-card">
        <header className="viewer-header">
          <h1>{state?.mode === "diff" ? "Diff 全屏查看" : "代码全屏查看"}</h1>
          <button className="close-button" onClick={() => window.close()} aria-label="关闭窗口">
            ×
          </button>
        </header>

        {loading ? (
          <div className="viewer-empty">正在加载内容...</div>
        ) : !state ? (
          <div className="viewer-empty">没有可展示的内容，请回到插件中重新点击全屏按钮。</div>
        ) : state.mode === "code" ? (
          <pre className="viewer-pre">{state.code}</pre>
        ) : (
          <pre className="viewer-pre viewer-diff-pre">
            {state.diffLines.map((line, index) => (
              <code key={`${line.type}-${index}`} className={line.type}>
                {line.type === "added" ? "+ " : line.type === "removed" ? "- " : "  "}
                {line.text}
              </code>
            ))}
          </pre>
        )}
      </section>
    </main>
  );
}
