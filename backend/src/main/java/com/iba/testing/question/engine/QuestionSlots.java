package com.iba.testing.question.engine;

import com.fasterxml.jackson.databind.JsonNode;
import com.iba.testing.question.QuestionType;

public final class QuestionSlots {

    private QuestionSlots() {
    }

    public static int count(JsonNode question, String examType) {
        Engine engine;
        try {
            engine = QuestionType.canonicalize(question.path("type").asText("")).engine();
        } catch (RuntimeException exception) {
            return 1;
        }
        if (engine == Engine.INLINE) {
            return Math.max(1, ContentNodes.blankIds(question.path("promptContent")).size());
        }
        if ("CUSTOM".equals(examType) && (engine == Engine.ERROR_HUNT || engine == Engine.JUDGEMENT || engine == Engine.MATCHING)) {
            return 1;
        }
        if (engine == Engine.ERROR_HUNT) {
            JsonNode errors = question.path("answerKey").path("errors");
            if (errors.isObject() && !errors.isEmpty()) {
                return errors.size();
            }
            return 1;
        }
        if (engine == Engine.JUDGEMENT) {
            JsonNode statements = question.path("options").path("statements");
            if (statements.isArray() && statements.size() > 0) {
                return statements.size();
            }
            return 1;
        }
        if (engine == Engine.MATCHING) {
            JsonNode left = question.path("options").path("left");
            if (left.isArray() && left.size() > 0) {
                return left.size();
            }
            return 1;
        }
        if (engine == Engine.MULTI_CHOICE) {
            return multiSelectSlots(question, examType);
        }
        return 1;
    }

    private static int multiSelectSlots(JsonNode question, String examType) {
        boolean ieltsMulti = "IELTS".equals(examType);
        if (!ieltsMulti) {
            return 1;
        }
        JsonNode correctIds = question.path("answerKey").path("correctOptionIds");
        if (correctIds.isArray() && correctIds.size() > 0) {
            return correctIds.size();
        }
        int selectCount = question.path("settings").path("selectCount").asInt(0);
        if (selectCount > 0) {
            return selectCount;
        }
        int points = question.path("scoringConfig").path("points").asInt(0);
        if (points > 1) {
            return points;
        }
        return 1;
    }
}