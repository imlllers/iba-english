package com.iba.testing.test;

import com.fasterxml.jackson.databind.JsonNode;

public final class ListeningTiming {

    private ListeningTiming() {
    }

    public static int questionLimit(JsonNode question) {
        if (question == null || question.isMissingNode()) {
            return 0;
        }
        return question.path("settings").path("timeLimitSeconds").asInt(0);
    }

    public static int questionLimit(String examType, JsonNode section, JsonNode question) {
        if (question == null || question.isMissingNode()) {
            return 0;
        }
        return questionLimit(question);
    }

    public static boolean questionAudioGated(JsonNode section, JsonNode question) {
        if (question == null || question.isMissingNode()) {
            return false;
        }
        if (nodeHasAudio(question.path("settings"))) {
            return true;
        }
        JsonNode settings = question.path("settings");
        if ("audio".equals(settings.path("mediaKind").asText("")) && !settings.path("mediaId").asText("").isBlank()) {
            return true;
        }
        String blockId = question.path("materialBlockId").asText("");
        if (blockId.isBlank() || section == null || section.isMissingNode()) {
            return false;
        }
        for (JsonNode block : section.path("materialBlocks")) {
            if (blockId.equals(block.path("id").asText()) && nodeHasAudio(block)) {
                return true;
            }
        }
        return false;
    }

    private static boolean nodeHasAudio(JsonNode node) {
        if (node == null || node.isMissingNode()) {
            return false;
        }
        if (itemsHaveAudio(node.path("items")) || itemsHaveAudio(node.path("content"))) {
            return true;
        }
        return "audio".equals(node.path("mediaKind").asText("")) && !node.path("mediaId").asText("").isBlank();
    }

    private static boolean itemsHaveAudio(JsonNode items) {
        if (!items.isArray()) {
            return false;
        }
        for (JsonNode item : items) {
            if ("audio".equals(item.path("kind").asText("")) && !item.path("mediaId").asText("").isBlank()) {
                return true;
            }
        }
        return false;
    }
}