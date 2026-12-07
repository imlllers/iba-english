import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { MantineProvider } from "@mantine/core";
import { ParticipantLiveResultBody } from "./ParticipantLiveResultBody";

afterEach(() => {
  cleanup();
});

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
});

function wrap(node: ReactNode) {
  return render(<MantineProvider>{node}</MantineProvider>);
}

describe("ParticipantLiveResultBody", () => {
  it("shows score, email, and close line", () => {
    wrap(
      <ParticipantLiveResultBody
        examType="TOEFL"
        resultDetail="score_only"
        showResultToParticipant
        emailResultToParticipant
        participantEmail="student@example.com"
        hasSpeakingSection
        scoreVisible
        score={42}
        maxScore={50}
      />,
    );
    expect(screen.getByText("Test completed").textContent).toBe("Test completed");
    expect(screen.getByText(/Your answers have been submitted/i).textContent).toContain("close this page");
    expect(screen.getByText("Overall Score").textContent).toBe("Overall Score");
    expect(screen.getByText("student@example.com").textContent).toBe("student@example.com");
  });

  it("shows email line without participant email when delivery is enabled", () => {
    wrap(
      <ParticipantLiveResultBody
        examType="TOEFL"
        resultDetail="score_only"
        showResultToParticipant={false}
        emailResultToParticipant
        hasSpeakingSection
        scoreVisible={false}
      />,
    );
    expect(screen.getByText(/Your result will be sent to/i).textContent).toContain("sent to");
  });

  it("shows incorrect answer explanations only", () => {
    wrap(
      <ParticipantLiveResultBody
        examType="CUSTOM"
        resultDetail="score_only"
        showResultToParticipant
        emailResultToParticipant={false}
        hasSpeakingSection
        scoreVisible
        score={1}
        maxScore={5}
        explanations={[
          { questionId: "a", number: 1, count: 1, correct: false, explanation: "Use past simple here." },
          { questionId: "b", number: 2, count: 1, correct: true, explanation: "Hidden" },
          { questionId: "c", number: 3, count: 1, correct: false },
        ]}
      />,
    );
    expect(screen.getByText("Incorrect answers").textContent).toBe("Incorrect answers");
    expect(screen.getByText("Use past simple here.").textContent).toBe("Use past simple here.");
    expect(screen.queryByText("Hidden")).toBeNull();
  });

  it("hides overall score for IELTS without Speaking section", () => {
    wrap(
      <ParticipantLiveResultBody
        examType="IELTS"
        resultDetail="sections_only"
        showResultToParticipant
        emailResultToParticipant={false}
        hasSpeakingSection={false}
        scoreVisible
        score={30}
        maxScore={40}
        scale={{
          title: "IELTS",
          complete: true,
          total: 7,
          totalMax: 9,
          hasLevels: true,
          level: "B2",
          sections: [
            {
              index: 0,
              name: "Listening",
              method: "table",
              min: 1,
              max: 9,
              step: 0.5,
              testSectionTitle: "Listening",
              raw: 30,
              rawMax: 40,
              score: 7,
              pending: false,
            },
          ],
        }}
      />,
    );
    expect(screen.queryByText("Overall Score")).toBeNull();
    expect(screen.getByText("Listening").textContent).toBe("Listening");
  });
});