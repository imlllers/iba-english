import { Box, Card } from "@mantine/core";
import type { ReactNode } from "react";
import { RunnerScrollPane } from "../../RunnerScrollPane";
import { TakeHeader } from "../../TakeHeader";
import { TOEFL_CARD_CONTENT_TOP_OFFSET } from "./toeflCardLayout";

export type RunnerStackedLayout = "toefl" | "toeic" | "ielts";

type ToeflTakeShellProps = {
  children: ReactNode;
  layout?: RunnerStackedLayout;
  centerContent?: boolean;
  fillHeight?: boolean;
  embedded?: boolean;
  demoNav?: ReactNode;
  headerCenter?: ReactNode;
  headerLeading?: ReactNode;
  headerChildren?: ReactNode;
  beforeWorkspace?: ReactNode;
  cardFooter?: ReactNode;
  demoCardFill?: boolean;
  fullWorkspace?: boolean;
  ieltsTakeChrome?: "live" | "demo";
};

export function ToeflTakeShell({
  children,
  layout = "toefl",
  centerContent = false,
  fillHeight = false,
  embedded = false,
  demoNav,
  headerCenter,
  headerLeading,
  headerChildren,
  beforeWorkspace,
  cardFooter,
  demoCardFill = false,
  fullWorkspace = false,
  ieltsTakeChrome,
}: ToeflTakeShellProps) {
  const fill = fillHeight || centerContent;
  const stretchPage = fillHeight || centerContent;
  const stackedScrollFill = fillHeight && (layout === "toeic" || layout === "ielts");
  const workspaceFull = fullWorkspace || layout === "ielts";
  const demoLayout = Boolean(demoNav);
  const demoFillCard = demoLayout && demoCardFill;
  const demoNavWidth = "var(--runner-toefl-demo-nav-min, 12rem)";
  const taskColumn = (
  <Box
    style={{
      flex: stretchPage ? 1 : undefined,
      minHeight: stretchPage ? 0 : undefined,
      display: "flex",
      flexDirection: "column",
      width: "100%",
    }}
  >
    <TakeHeader variant="stacked" tone="iba" center={headerCenter} leading={headerLeading}>
      {headerChildren}
    </TakeHeader>
    <Card
      w="100%"
      shadow="sm"
      bg="white"
      className="runner-task-card"
      style={{
        flex: fill ? 1 : undefined,
        minHeight: fill ? 0 : undefined,
        display: fill ? "flex" : undefined,
        flexDirection: fill ? "column" : undefined,
        overflow: fill ? "hidden" : undefined,
        borderTopLeftRadius: 0,
        borderTopRightRadius: 0,
      }}
    >
      {stackedScrollFill ? (
        <>
          <RunnerScrollPane variant="embed" style={{ flex: 1, minHeight: 0, width: "100%" }}>
            <Box
              className="runner-toeic-task-fill"
              px="md"
              py="sm"
              style={{
                display: "flex",
                flexDirection: "column",
                width: "100%",
                flex: 1,
                minHeight: 0,
              }}
            >
              {children}
            </Box>
          </RunnerScrollPane>
          {cardFooter ? (
            <Box
              className={`runner-demo-page-nav runner-demo-page-nav--in-card${layout === "toeic" || layout === "ielts" ? " runner-toeic-page-nav" : ""}`}
              style={{
                flex: "none",
                background: "var(--mantine-color-white)",
              }}
            >
              {cardFooter}
            </Box>
          ) : null}
        </>
      ) : (
        <Box
          px="md"
          py="sm"
          style={{
            flex: fill ? 1 : undefined,
            minHeight: fill ? 0 : undefined,
            overflow: fill ? (centerContent ? "auto" : "hidden") : undefined,
            display: "flex",
            flexDirection: "column",
            ...(centerContent
              ? {
                justifyContent: "flex-start",
                alignItems: "center",
                width: "100%",
                paddingTop: TOEFL_CARD_CONTENT_TOP_OFFSET,
              }
              : {}),
          }}
        >
          {children}
        </Box>
      )}
    </Card>
  </Box>
);

  return (
    <Box
      data-runner-layout={embedded ? undefined : layout}
      data-ielts-take-chrome={!embedded && layout === "ielts" ? (ieltsTakeChrome ?? "live") : undefined}
      style={{
        minHeight: embedded ? 0 : "100dvh",
        height: embedded ? "100%" : stretchPage ? "100dvh" : undefined,
        flex: embedded ? 1 : undefined,
        display: "flex",
        flexDirection: "column",
        background: embedded ? undefined : "var(--color-page)",
        overflow: fillHeight ? "hidden" : undefined,
      }}
    >
      <Box
        component="main"
        id="main"
        style={{
          flex: stretchPage ? 1 : undefined,
          minHeight: stretchPage ? 0 : undefined,
          display: "flex",
          flexDirection: "column",
          overflow: fillHeight ? "hidden" : undefined,
          paddingBlock: "var(--space-16)",
          paddingInline: "var(--space-16)",
        }}
      >
        {beforeWorkspace}
        <Box
          className="runner-toefl-workspace"
          style={{
            flex: stretchPage ? 1 : undefined,
            minHeight: stretchPage ? 0 : undefined,
            width: "100%",
            maxWidth: demoLayout || workspaceFull ? "none" : "var(--runner-toefl-card-max)",
            marginInline: demoLayout || workspaceFull ? 0 : "auto",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {demoLayout ? (
            <Box
              className="runner-toefl-workspace-row"
              style={{
                flex: 1,
                minHeight: 0,
                width: "100%",
                display: "flex",
                flexDirection: "row",
                alignItems: "stretch",
                gap: "var(--mantine-spacing-md)",
              }}
            >
              {demoFillCard ? null : (
                <Box
                  aria-hidden
                  className="runner-toefl-demo-nav-balancer"
                  style={{ flex: "1 1 0", minWidth: 0 }}
                />
              )}
              <Box
                className="runner-toefl-card-column"
                style={{
                  flex: demoFillCard ? "1 1 0" : "0 1 var(--runner-toefl-card-max)",
                  minWidth: 0,
                  minHeight: 0,
                  height: stretchPage ? "100%" : undefined,
                  width: demoFillCard ? "100%" : "min(100%, var(--runner-toefl-card-max))",
                  maxWidth: demoFillCard ? "none" : "var(--runner-toefl-card-max)",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                {taskColumn}
              </Box>
              <Box
                className="runner-toefl-demo-nav-column"
                style={{
                  flex: demoFillCard ? `0 0 ${demoNavWidth}` : "1 1 0",
                  width: demoFillCard ? demoNavWidth : undefined,
                  maxWidth: demoFillCard ? demoNavWidth : undefined,
                  minWidth: demoNavWidth,
                  minHeight: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignSelf: "stretch",
                }}
              >
                {demoNav}
              </Box>
            </Box>
          ) : (
            taskColumn
          )}
        </Box>
      </Box>
    </Box>
  );
}