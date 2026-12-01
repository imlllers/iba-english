import { Box } from "@mantine/core";
import type { CSSProperties, ReactNode } from "react";
import { RunnerScrollPane } from "./RunnerScrollPane";

type RunnerDemoChromeLayoutProps = {
  children: ReactNode;
  nav: ReactNode;
  scrollBody?: boolean;
  style?: CSSProperties;
  className?: string;
};

export function RunnerDemoChromeLayout({
  children,
  nav,
  scrollBody = true,
  style,
  className,
}: RunnerDemoChromeLayoutProps) {
  return (
    <Box
      className={className}
      style={{
        flex: 1,
        minHeight: 0,
        display: "flex",
        flexDirection: "column",
        width: "100%",
        ...style,
      }}
    >
      {scrollBody ? (
        <RunnerScrollPane
          variant="embed"
          style={{ flex: 1, minHeight: 0, width: "100%" }}
        >
          {children}
        </RunnerScrollPane>
      ) : (
        <Box style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", minWidth: 0, overflow: "hidden" }}>
          {children}
        </Box>
      )}
      <Box
        className="runner-demo-page-nav runner-demo-page-nav--in-card"
        style={{
          flex: "none",
          background: "var(--mantine-color-white)",
        }}
      >
        {nav}
      </Box>
    </Box>
  );
}

export function withDemoPageNav(
  demoMode: boolean,
  nav: ReactNode | null,
  content: ReactNode,
  inCardFooter = false,
  scrollBody = true,
) {
  if (nav && (demoMode || inCardFooter)) {
    return (
      <RunnerDemoChromeLayout nav={nav} scrollBody={scrollBody}>
        {content}
      </RunnerDemoChromeLayout>
    );
  }
  return (
    <>
      {content}
      {nav}
    </>
  );
}